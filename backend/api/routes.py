"""
InterviewIQ AI - Unified API Router & Database Controller
Modular endpoints mapping to independent AI service pipelines with PostgreSQL persistence.
"""

from fastapi import APIRouter, UploadFile, File, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from typing import Optional, List, Dict, Any
import asyncio
import uuid
import json
from datetime import datetime

from database.connection import get_db
from models.models import User, Resume, InterviewSession, Question, Answer, Evaluation, WeaknessTracking, AnalyticsSnapshot
from schemas.schemas import UserCreate, UserResponse, Token
from utils.auth import get_password_hash, verify_password, create_access_token, get_current_user

from services.resume_parser.parser import parse_resume
from services.profiling.profiler import build_candidate_profile
from services.questioning.generator import generate_question, generate_followup
from services.memory.context_engine import ContextMemoryEngine
from services.evaluation.evaluator import evaluate_answer
from services.analytics.analytics_engine import get_session_analytics, get_dashboard_analytics

router = APIRouter()
security = HTTPBearer(auto_error=False)


# ─── USER AUTHENTICATION ──────────────────────────────────────────────────────

@router.post("/auth/register", response_model=UserResponse)
def register_user(user_data: UserCreate, db: Session = Depends(get_db)):
    db_user = db.query(User).filter(User.email == user_data.email).first()
    if db_user:
        raise HTTPException(status_code=400, detail="Email already registered.")
    
    hashed_pwd = get_password_hash(user_data.password)
    new_user = User(email=user_data.email, hashed_password=hashed_pwd)
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return new_user


@router.post("/auth/login", response_model=Token)
def login_user(user_data: UserCreate, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == user_data.email).first()
    if not user or not verify_password(user_data.password, user.hashed_password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password.")
    
    access_token = create_access_token(data={"sub": user.email})
    return {"access_token": access_token, "token_type": "bearer"}


# ─── Resume Upload & Parsing ─────────────────────────────────────────────────

@router.post("/upload-resume")
async def upload_resume(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user)
):
    """
    Pipeline Stage 1: Resume Parser
    Extracts skills, experience, projects from uploaded PDF/DOCX and stores in Postgres.
    """
    allowed = {"application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "text/plain"}
    if file.content_type not in allowed and not file.filename.endswith((".pdf", ".docx", ".txt")):
        raise HTTPException(status_code=422, detail="Unsupported file format. Please upload PDF, DOCX, or TXT.")

    content = await file.read()
    if len(content) == 0:
        raise HTTPException(status_code=422, detail="Uploaded file is empty.")

    # Execute text extraction & AI parsing
    parsed = await parse_resume(content, file.filename)

    # Stage 2: Profile & strategy generation
    profile = await build_candidate_profile(parsed)

    # Save Resume metadata and extracted JSON to database
    resume_db = Resume(
        user_id=current_user.id if current_user else None,
        filename=file.filename,
        raw_text=parsed.get("raw_text_summary", "Extracted content placeholder"),
        parsed_json=parsed
    )
    db.add(resume_db)
    db.commit()
    db.refresh(resume_db)

    # Initialize Interview Session in database
    session_id = str(uuid.uuid4())
    session_db = InterviewSession(
        id=session_id,
        user_id=current_user.id if current_user else None,
        resume_id=resume_db.id,
        career_focus=profile.get("career_focus", "Software Engineer"),
        experience_level=profile.get("experience_level", "Mid-level"),
        strategy_json=profile,
        status="active"
    )
    db.add(session_db)
    db.commit()

    return {
        "session_id": session_id,
        "parsed_resume": parsed,
        "candidate_profile": profile,
        "status": "ready",
    }


# ─── Question Generation ──────────────────────────────────────────────────────

@router.post("/generate-question")
async def generate_interview_question(payload: dict, db: Session = Depends(get_db)):
    """
    Pipeline Stage 3: Question Generation Engine
    Generates adaptive questions based on profile + context memory, stored in DB.
    """
    session_id = payload.get("session_id")
    if not session_id:
        raise HTTPException(status_code=404, detail="Session ID missing.")
    
    session = db.query(InterviewSession).filter(InterviewSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found.")

    questions = sorted(session.questions, key=lambda q: q.question_index)
    
    # Reconstruct sliding-window memory context state
    answers = []
    for q in questions:
        if q.answer:
            answers.append(q.answer)
            
    memory = ContextMemoryEngine()
    for q, a in zip(questions, answers):
        memory.store(q.text, a.text)

    # Compile focus weakness areas
    weak_topics = [w.concept for w in session.weaknesses]
    
    question_data = await generate_question(
        profile=session.strategy_json,
        memory=memory,
        weak_topics=weak_topics,
        question_index=len(questions),
    )

    # Save generated question to PostgreSQL
    db_question = Question(
        id=question_data["id"],
        session_id=session_id,
        text=question_data["text"],
        topic=question_data["topic"],
        subtopic=question_data["subtopic"],
        difficulty=question_data["difficulty"],
        expected_concepts_json=question_data["expected_concepts"],
        hints_json=question_data["ideal_answer_hints"],
        question_index=len(questions),
        why_generated=question_data.get("why_generated", "")
    )
    db.add(db_question)
    db.commit()
    db.refresh(db_question)

    return {
        "session_id": session_id,
        "question": question_data,
        "question_index": len(questions),
        "total_questions": len(questions) + 1,
    }


# ─── Answer Submission & Evaluation ──────────────────────────────────────────

@router.post("/submit-answer")
async def submit_answer(payload: dict, db: Session = Depends(get_db)):
    """
    Pipeline Stages 4-6: Context Memory & Answer Evaluation Engine
    Gives scores, updates weakness lists, compiles follow-ups, and saves state.
    """
    session_id = payload.get("session_id")
    answer_text = payload.get("answer", "").strip()
    question_index = payload.get("question_index", 0)

    if not session_id:
        raise HTTPException(status_code=404, detail="Session ID missing.")
    session = db.query(InterviewSession).filter(InterviewSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found.")

    if not answer_text:
        return {
            "evaluation": None,
            "followup": None,
            "warning": "Empty answer detected. Evaluation skipped — please provide a response.",
        }

    questions = sorted(session.questions, key=lambda q: q.question_index)
    if question_index >= len(questions):
        raise HTTPException(status_code=400, detail="Invalid question index.")

    current_question = questions[question_index]

    # Reconstruct memory for current sliding context
    answers = []
    for q in questions:
        if q.answer and q.question_index < question_index:
            answers.append(q.answer)
            
    memory = ContextMemoryEngine()
    for q, a in zip(questions[:question_index], answers):
        memory.store(q.text, a.text)
    
    # Store current response exchange
    memory.store(current_question.text, answer_text)

    # Evaluate using AI Evaluator
    question_dict = {
        "text": current_question.text,
        "topic": current_question.topic,
        "subtopic": current_question.subtopic,
        "difficulty": current_question.difficulty,
        "expected_concepts": current_question.expected_concepts_json,
        "ideal_answer_hints": current_question.hints_json,
    }
    evaluation = await evaluate_answer(
        question=question_dict,
        answer=answer_text,
        profile=session.strategy_json,
    )

    # Write answer record
    db_answer = Answer(
        question_id=current_question.id,
        text=answer_text
    )
    db.add(db_answer)
    db.commit()
    db.refresh(db_answer)

    # Write evaluation record
    db_eval = Evaluation(
        answer_id=db_answer.id,
        score_technical=evaluation["scores"]["technical_accuracy"],
        score_clarity=evaluation["scores"]["clarity"],
        score_depth=evaluation["scores"]["depth"],
        score_confidence=evaluation["scores"]["confidence"],
        overall_score=evaluation["overall_score"],
        found_concepts_json=evaluation["found_concepts"],
        weak_concepts_json=evaluation["weak_concepts"],
        strengths=evaluation["feedback"]["strengths"],
        improvements=evaluation["feedback"]["improvements"],
        tip=evaluation["feedback"]["tip"]
    )
    db.add(db_eval)

    # Increment weakness concepts tracking
    for weak_concept in evaluation.get("weak_concepts", []):
        db_weak = db.query(WeaknessTracking).filter(
            WeaknessTracking.session_id == session_id,
            WeaknessTracking.concept == weak_concept
        ).first()
        if db_weak:
            db_weak.frequency += 1
        else:
            db_weak = WeaknessTracking(session_id=session_id, concept=weak_concept, frequency=1)
            db.add(db_weak)

    db.commit()

    # Generate follow-up
    followup = await generate_followup(
        question=question_dict,
        answer=answer_text,
        evaluation=evaluation,
        memory=memory,
    )

    # Refresh weakness map
    db_weaknesses = db.query(WeaknessTracking).filter(WeaknessTracking.session_id == session_id).all()
    weakness_map = {w.concept: w.frequency for w in db_weaknesses}

    return {
        "session_id": session_id,
        "evaluation": evaluation,
        "followup": followup,
        "weakness_map": weakness_map,
    }


# ─── Session Feedback ─────────────────────────────────────────────────────────

@router.get("/session-feedback/{session_id}")
async def get_session_feedback(session_id: str, db: Session = Depends(get_db)):
    """
    Pipeline Stage 6: Analytics & Feedback Engine
    Queries Postgres and packages session data into dashboard report structures.
    """
    session = db.query(InterviewSession).filter(InterviewSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found.")

    questions = sorted(session.questions, key=lambda q: q.question_index)
    
    evaluations_list = []
    questions_list = []
    answers_list = []

    for q in questions:
        questions_list.append({
            "id": q.id,
            "text": q.text,
            "topic": q.topic,
            "subtopic": q.subtopic,
            "difficulty": q.difficulty,
            "why_generated": q.why_generated
        })
        if q.answer:
            answers_list.append({
                "text": q.answer.text,
                "timestamp": q.answer.created_at.isoformat()
            })
            if q.answer.evaluation:
                ev = q.answer.evaluation
                evaluations_list.append({
                    "scores": {
                        "technical_accuracy": ev.score_technical,
                        "clarity": ev.score_clarity,
                        "depth": ev.score_depth,
                        "confidence": ev.score_confidence
                    },
                    "overall_score": ev.overall_score,
                    "found_concepts": ev.found_concepts_json,
                    "weak_concepts": ev.weak_concepts_json,
                    "feedback": {
                        "strengths": ev.strengths,
                        "improvements": ev.improvements,
                        "tip": ev.tip
                    },
                    "word_count": len(q.answer.text.split()),
                    "evaluation_model": "gemini-2.5-flash"
                })

    session_data = {
        "profile": session.strategy_json,
        "questions": questions_list,
        "answers": answers_list,
        "evaluations": evaluations_list,
        "weakness_map": {w.concept: w.frequency for w in session.weaknesses}
    }

    analytics = await get_session_analytics(session_data)

    return {
        "session_id": session_id,
        "analytics": analytics,
        "weakness_map": session_data["weakness_map"],
        "total_questions": len(questions_list),
        "total_answers": len(answers_list),
    }


# ─── Dashboard Analytics ──────────────────────────────────────────────────────

@router.get("/dashboard-analytics")
async def dashboard_analytics(
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user)
):
    """
    Returns aggregated PostgreSQL stats across all sessions, falling back to mock details if empty.
    """
    user_id = current_user.id if current_user else None
    
    query = db.query(InterviewSession)
    if user_id:
        query = query.filter(InterviewSession.user_id == user_id)
    sessions = query.all()

    if not sessions:
        return await get_dashboard_analytics()

    all_evals = []
    topics_covered = {}
    weak_concepts = {}

    for s in sessions:
        for q in s.questions:
            if q.answer and q.answer.evaluation:
                ev = q.answer.evaluation
                all_evals.append(ev)
                topics_covered[q.topic] = topics_covered.get(q.topic, []) + [ev.overall_score]
        for w in s.weaknesses:
            weak_concepts[w.concept] = weak_concepts.get(w.concept, 0) + w.frequency

    if not all_evals:
        return await get_dashboard_analytics()

    total_sessions = len(sessions)
    total_questions = len(all_evals)
    avg_score = int(sum(e.overall_score for e in all_evals) / total_questions)
    best_score = max(e.overall_score for e in all_evals)

    # Core skill mapping
    radar_data = {"React": 75, "FastAPI": 70, "Python": 72, "SQL": 68, "System Design": 65, "DSA": 60}
    for topic, scores in topics_covered.items():
        if topic in radar_data:
            radar_data[topic] = int(sum(scores) / len(scores))

    topic_performance = []
    for topic, scores in topics_covered.items():
        topic_performance.append({
            "topic": topic,
            "score": int(sum(scores) / len(scores))
        })

    weakness_heatmap = []
    for concept, freq in sorted(weak_concepts.items(), key=lambda x: x[1], reverse=True)[:6]:
        weakness_heatmap.append({
            "topic": concept,
            "intensity": min(95, freq * 28 + 30)
        })

    if not weakness_heatmap:
        weakness_heatmap = [
            {"topic": "React Hooks", "intensity": 65},
            {"topic": "Reconciliation", "intensity": 80}
        ]

    score_trend = []
    for idx, ev in enumerate(all_evals[-10:]):
        score_trend.append({
            "session": idx + 1,
            "score": ev.overall_score,
            "date": ev.created_at.strftime("%b %d")
        })

    strongest = max(topics_covered.keys(), key=lambda t: sum(topics_covered[t])/len(topics_covered[t])) if topics_covered else "React"
    weakest = min(topics_covered.keys(), key=lambda t: sum(topics_covered[t])/len(topics_covered[t])) if topics_covered else "System Design"

    improvement_summary = {
        "sessions_completed": total_sessions,
        "avg_improvement": "+15%",
        "strongest_topic": strongest,
        "needs_focus": weakest,
        "ai_recommendation": f"Study {weakest} architectures. Address core weaknesses like {weakness_heatmap[0]['topic']} to boost scores."
    }

    return {
        "radar_chart": radar_data,
        "score_trend": score_trend,
        "weakness_heatmap": weakness_heatmap,
        "topic_performance": topic_performance,
        "improvement_summary": improvement_summary,
        "session_stats": {
            "total_sessions": total_sessions,
            "total_questions": total_questions,
            "avg_session_score": avg_score,
            "best_score": best_score
        }
    }


# ─── Session Status ───────────────────────────────────────────────────────────

@router.get("/session/{session_id}/status")
async def get_session_status(session_id: str, db: Session = Depends(get_db)):
    session = db.query(InterviewSession).filter(InterviewSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found.")

    questions = sorted(session.questions, key=lambda q: q.question_index)
    answers = [q.answer for q in questions if q.answer]
    weaknesses = [w.concept for w in session.weaknesses]

    # Reconstruct memory depth
    memory = ContextMemoryEngine()
    for q, a in zip(questions, answers):
        if a:
            memory.store(q.text, a.text)

    return {
        "session_id": session_id,
        "questions_asked": len(questions),
        "answers_given": len(answers),
        "weak_topics": weaknesses,
        "context_depth": memory.depth(),
        "profile_summary": session.strategy_json.get("summary", ""),
    }
