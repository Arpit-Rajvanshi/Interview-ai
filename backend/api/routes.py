"""
InterviewIQ AI - Unified API Router & Database Controller
Modular endpoints mapping to independent AI service pipelines with SQLite persistence.
Includes SSE streaming endpoint for real-time agent thought broadcasting.
"""

from fastapi import APIRouter, UploadFile, File, HTTPException, Depends, status
from fastapi.responses import StreamingResponse
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from typing import Optional, List, Dict, Any
import asyncio
import uuid
import json
from datetime import datetime

from database.connection import get_db
from models.models import (
    User, Resume, InterviewSession, Question, Answer,
    Evaluation, WeaknessTracking, AnalyticsSnapshot, AgentLog
)
from schemas.schemas import UserCreate, UserResponse, Token
from utils.auth import get_password_hash, verify_password, create_access_token, get_current_user

from services.agents.coordinator import AgentCoordinator
from services.agents.event_bus import event_bus
from services.analytics.analytics_engine import get_dashboard_analytics

router = APIRouter()
coordinator = AgentCoordinator()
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
    current_user: Optional[User] = Depends(get_current_user),
):
    """
    Pipeline Stage 1-2: Resume Intelligence Agent + Candidate Profiling Agent
    Extracts metadata, performs Claims Inconsistency Audit, and maps personalized strategy roadmap.
    """
    allowed = {
        "application/pdf",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "text/plain",
    }
    if file.content_type not in allowed and not file.filename.endswith((".pdf", ".docx", ".txt")):
        raise HTTPException(status_code=422, detail="Unsupported file format. Please upload PDF, DOCX, or TXT.")

    content = await file.read()
    if len(content) == 0:
        raise HTTPException(status_code=422, detail="Uploaded file is empty.")

    user_id = current_user.id if current_user else None
    result = await coordinator.handle_resume_upload(db, content, file.filename, user_id)
    return result


# ─── SSE: Real-Time Agent Event Streaming ────────────────────────────────────

@router.get("/session/{session_id}/stream")
async def stream_agent_events(session_id: str, db: Session = Depends(get_db)):
    """
    Server-Sent Events (SSE) endpoint.
    The frontend connects here to receive live agent thoughts, decisions,
    and inter-agent communication events in real time.
    """
    # Verify session exists
    session = db.query(InterviewSession).filter(InterviewSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found.")

    coordinator.ensure_stream(session_id)

    async def event_generator():
        async for sse_chunk in event_bus.stream_session_events(session_id):
            yield sse_chunk

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


# ─── Question Generation ──────────────────────────────────────────────────────

@router.post("/generate-question")
async def generate_interview_question(payload: dict, db: Session = Depends(get_db)):
    """
    Pipeline Stage 3: Orchestrator + Questioning Agents
    Decides next phase, checks project matches, adapts difficulty, and creates question.
    """
    session_id = payload.get("session_id")
    if not session_id:
        raise HTTPException(status_code=400, detail="Session ID missing.")
    try:
        return await coordinator.get_next_question(db, session_id)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


# ─── Answer Submission & Evaluation ──────────────────────────────────────────

@router.post("/submit-answer")
async def submit_answer(payload: dict, db: Session = Depends(get_db)):
    """
    Pipeline Stage 4-7: Evaluator + Weakness + Follow-up questioning agents.
    Evaluates depth, clarity, accuracy, trade-offs, detects hallucinations, and plans follow-up.
    """
    session_id = payload.get("session_id")
    answer_text = payload.get("answer", "").strip()
    question_index = payload.get("question_index", 0)

    if not session_id:
        raise HTTPException(status_code=400, detail="Session ID missing.")
    if not answer_text:
        return {
            "evaluation": None,
            "followup": None,
            "warning": "Empty answer detected. Evaluation skipped.",
        }
    try:
        return await coordinator.submit_candidate_answer(db, session_id, answer_text, question_index)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


# ─── Session Feedback ─────────────────────────────────────────────────────────

@router.get("/session-feedback/{session_id}")
async def get_session_feedback(session_id: str, db: Session = Depends(get_db)):
    """
    Pipeline Stage 8: Analytics Agent
    Synthesizes long-term stats, velocity, and readiness scores.
    """
    try:
        return await coordinator.get_session_feedback_insights(db, session_id)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


# ─── Dashboard Analytics ──────────────────────────────────────────────────────

@router.get("/dashboard-analytics")
async def dashboard_analytics(
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user),
):
    """
    Returns aggregated stats across all sessions, falling back to mock details if empty.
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

    radar_data = {"React": 75, "FastAPI": 70, "Python": 72, "SQL": 68, "System Design": 65, "DSA": 60}
    for topic, scores in topics_covered.items():
        if topic in radar_data:
            radar_data[topic] = int(sum(scores) / len(scores))

    topic_performance = [
        {"topic": t, "score": int(sum(s) / len(s))}
        for t, s in topics_covered.items()
    ]

    weakness_heatmap = [
        {"topic": concept, "intensity": min(95, freq * 28 + 30)}
        for concept, freq in sorted(weak_concepts.items(), key=lambda x: x[1], reverse=True)[:6]
    ]
    if not weakness_heatmap:
        weakness_heatmap = [
            {"topic": "React Hooks", "intensity": 65},
            {"topic": "Reconciliation", "intensity": 80},
        ]

    score_trend = [
        {"session": idx + 1, "score": ev.overall_score, "date": ev.created_at.strftime("%b %d")}
        for idx, ev in enumerate(all_evals[-10:])
    ]

    strongest = (
        max(topics_covered.keys(), key=lambda t: sum(topics_covered[t]) / len(topics_covered[t]))
        if topics_covered else "React"
    )
    weakest = (
        min(topics_covered.keys(), key=lambda t: sum(topics_covered[t]) / len(topics_covered[t]))
        if topics_covered else "System Design"
    )

    improvement_summary = {
        "sessions_completed": total_sessions,
        "avg_improvement": "+15%",
        "strongest_topic": strongest,
        "needs_focus": weakest,
        "ai_recommendation": (
            f"Study {weakest} architectures. "
            f"Address core weaknesses like {weakness_heatmap[0]['topic']} to boost scores."
        ),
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
            "best_score": best_score,
        },
    }


# ─── Session Status ───────────────────────────────────────────────────────────

@router.get("/session/{session_id}/status")
async def get_session_status(session_id: str, db: Session = Depends(get_db)):
    session = db.query(InterviewSession).filter(InterviewSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found.")

    questions = sorted(session.questions, key=lambda q: q.question_index)
    
    questions_list = []
    answers_list = []
    evaluations_list = []
    for q in questions:
        questions_list.append({
            "id": q.id,
            "text": q.text,
            "topic": q.topic,
            "subtopic": q.subtopic,
            "difficulty": q.difficulty,
            "expected_concepts": q.expected_concepts_json,
            "ideal_answer_hints": q.hints_json,
            "question_index": q.question_index,
            "why_generated": q.why_generated,
        })
        if q.answer:
            answers_list.append(q.answer.text)
            if q.answer.evaluation:
                evaluations_list.append({
                    "id": q.answer.evaluation.id,
                    "overall_score": q.answer.evaluation.overall_score,
                    "scores": {
                        "technical_accuracy": q.answer.evaluation.score_technical,
                        "clarity": q.answer.evaluation.score_clarity,
                        "depth": q.answer.evaluation.score_depth,
                        "confidence": q.answer.evaluation.score_confidence,
                        "architecture_understanding": q.answer.evaluation.score_architecture,
                        "tradeoff_reasoning": q.answer.evaluation.score_tradeoff,
                    },
                    "found_concepts": q.answer.evaluation.found_concepts_json,
                    "weak_concepts": q.answer.evaluation.weak_concepts_json,
                    "feedback": {
                        "strengths": q.answer.evaluation.strengths,
                        "improvements": q.answer.evaluation.improvements,
                        "tip": q.answer.evaluation.tip,
                    }
                })

    weakness_map = {w.concept: w.frequency for w in session.weaknesses}

    return {
        "session_id": session_id,
        "status": session.status,
        "career_focus": session.career_focus,
        "experience_level": session.experience_level,
        "created_at": session.created_at.isoformat(),
        "candidate_profile": session.strategy_json,
        "questions": questions_list,
        "answers": answers_list,
        "evaluations": evaluations_list,
        "weakness_map": weakness_map,
        "questions_asked": len(questions_list),
        "answers_given": len(answers_list),
        "context_depth": len(answers_list),
    }


# ─── Agent Logs ───────────────────────────────────────────────────────────────

@router.get("/session/{session_id}/agent-logs")
async def get_session_agent_logs(session_id: str, db: Session = Depends(get_db)):
    logs = (
        db.query(AgentLog)
        .filter(AgentLog.session_id == session_id)
        .order_by(AgentLog.created_at.asc())
        .all()
    )
    return [
        {
            "id": l.id,
            "agent_name": l.agent_name,
            "action": l.action,
            "message": l.message,
            "data": l.data_json,
            "created_at": l.created_at.isoformat(),
        }
        for l in logs
    ]


# ─── Session History ──────────────────────────────────────────────────────────

@router.get("/sessions")
async def list_sessions(
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user),
):
    """Returns a list of all interview sessions for this user (or all if no auth)."""
    query = db.query(InterviewSession).order_by(InterviewSession.created_at.desc())
    if current_user:
        query = query.filter(InterviewSession.user_id == current_user.id)
    sessions = query.limit(20).all()

    result = []
    for s in sessions:
        questions = s.questions
        evals = [q.answer.evaluation for q in questions if q.answer and q.answer.evaluation]
        avg_score = int(sum(e.overall_score for e in evals) / len(evals)) if evals else 0

        result.append({
            "session_id": s.id,
            "career_focus": s.career_focus,
            "experience_level": s.experience_level,
            "status": s.status,
            "questions_count": len(questions),
            "answers_count": len([q for q in questions if q.answer]),
            "avg_score": avg_score,
            "created_at": s.created_at.isoformat(),
        })

    return result
