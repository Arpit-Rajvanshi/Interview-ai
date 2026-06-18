"""
Agent Coordinator Service — Agentic Edition
============================================
Coordinates the 8 specialized agents using the AgentEventBus.
Each agent emits events after completing its work. The coordinator
wires up agent pipelines and ensures the SSE stream is populated
with real-time thoughts so the frontend can display live agent reasoning.

Agentic Patterns Used:
  - Event-driven orchestration (agents publish, coordinator wires handlers)
  - Autonomous difficulty escalation (Orchestrator decides, fires event)
  - Semantic memory retrieval (Memory agent drives context injection)
  - Weakness feedback loop (Weakness agent feeds back into Questioner)
"""
from typing import Dict, Any, List, Optional
import uuid
import json
from sqlalchemy.orm import Session

from models.models import (
    User, Resume, InterviewSession, Question, Answer,
    Evaluation, WeaknessTracking, AgentLog, SemanticMemory
)
from services.agents.resume_intel import ResumeIntelAgent
from services.agents.profiler import ProfilerAgent
from services.agents.orchestrator import OrchestratorAgent
from services.agents.questioner import QuestionerAgent
from services.agents.memory import MemoryAgent
from services.agents.evaluator import EvaluatorAgent
from services.agents.weakness import WeaknessAgent
from services.agents.analytics import AnalyticsAgent
from services.agents.event_bus import event_bus, AgentEvent, EventTypes


class AgentCoordinator:
    def __init__(self):
        self.resume_agent = ResumeIntelAgent()
        self.profiler_agent = ProfilerAgent()
        self.orchestrator = OrchestratorAgent()
        self.questioner = QuestionerAgent()
        self.memory_agent = MemoryAgent()
        self.evaluator = EvaluatorAgent()
        self.weakness_agent = WeaknessAgent()
        self.analytics_agent = AnalyticsAgent()

        # Wire up inter-agent subscriptions
        self._register_subscriptions()

    def _register_subscriptions(self):
        """
        Register reactive handlers so agents respond to each other's events.
        This is what makes the system truly agentic — agents listen and react.
        """
        # When resume is parsed → Orchestrator opens the session stream
        event_bus.subscribe(EventTypes.RESUME_PARSED, self._on_resume_parsed)
        # When a new weakness is diagnosed → Questioner is notified via event
        event_bus.subscribe(EventTypes.WEAKNESS_DIAGNOSED, self._on_weakness_diagnosed)

    async def _on_resume_parsed(self, event: AgentEvent):
        """React to resume_parsed: emit an agent_thinking from Profiler."""
        session_id = event.session_id
        if session_id:
            await self.profiler_agent.emit_thinking(
                f"Received resume data from {event.sender}. Building candidate profile and interview roadmap...",
                session_id=session_id,
            )

    async def _on_weakness_diagnosed(self, event: AgentEvent):
        """React to weakness_diagnosed: Questioner acknowledges and adjusts strategy."""
        session_id = event.session_id
        if session_id:
            weak_topics = event.data.get("weak_topics", [])
            if weak_topics:
                await self.questioner.emit_thinking(
                    f"Weakness signal received. Will probe these gaps in next question: {', '.join(weak_topics[:3])}",
                    session_id=session_id,
                )

    # ─── Ensure SSE stream is open for a session ──────────────────────────────
    def ensure_stream(self, session_id: str):
        """Open the SSE queue for this session if not already open."""
        event_bus.open_session_stream(session_id)

    # ─── Pipeline 1: Resume Upload ───────────────────────────────────────────
    async def handle_resume_upload(
        self, db: Session, file_content: bytes, filename: str, user_id: Optional[int]
    ) -> Dict[str, Any]:
        """Runs Resume Intel + Candidate Profiler to initialize session state."""
        # Pre-generate session_id so we can stream events from the start
        session_id = str(uuid.uuid4())
        self.ensure_stream(session_id)

        # ── Agent 1: Resume Intelligence ──
        await self.resume_agent.emit_thinking(
            f"Extracting text from '{filename}'. Running claims inconsistency audit...",
            session_id=session_id,
        )
        parsed_data = await self.resume_agent.parse_and_validate(file_content, filename, session_id=session_id)

        await event_bus.publish(AgentEvent(
            event_type=EventTypes.RESUME_PARSED,
            sender=self.resume_agent.name,
            session_id=session_id,
            message=(
                f"Extracted {len(parsed_data.get('skills', []))} skills. "
                f"Experience: {parsed_data.get('experience_level')}. "
                f"Inconsistencies: {len(parsed_data.get('inconsistencies', []))}."
            ),
            data={
                "skills_count": len(parsed_data.get("skills", [])),
                "experience_level": parsed_data.get("experience_level"),
                "inconsistencies": parsed_data.get("inconsistencies", []),
            },
        ))

        # ── Agent 2: Candidate Profiler ──
        await self.profiler_agent.emit_thinking(
            "Analyzing skills, experience timeline, and project history to design the interview roadmap...",
            session_id=session_id,
        )
        profile_data = await self.profiler_agent.build_profile(parsed_data, session_id=session_id)

        await event_bus.publish(AgentEvent(
            event_type=EventTypes.PROFILE_BUILT,
            sender=self.profiler_agent.name,
            session_id=session_id,
            message=(
                f"Profile built. Career focus: {profile_data.get('career_focus')}. "
                f"Roadmap: {profile_data.get('roadmap', {}).get('order')}."
            ),
            data=profile_data,
        ))

        # ── Write Resume record ──
        db_resume = Resume(
            user_id=user_id,
            filename=filename,
            raw_text=parsed_data.get("raw_text", "Empty resume"),
            parsed_json=parsed_data,
        )
        db.add(db_resume)
        db.commit()
        db.refresh(db_resume)

        # ── Create Session with pre-generated ID ──
        db_session = InterviewSession(
            id=session_id,
            user_id=user_id,
            resume_id=db_resume.id,
            career_focus=profile_data.get("career_focus", "Full-Stack Engineer"),
            experience_level=profile_data.get("experience_level", "Mid-Level"),
            strategy_json=profile_data,
            status="active",
        )
        db.add(db_session)
        db.commit()

        # ── Launch background project embedding indexing ──
        projects = parsed_data.get("projects", [])
        import asyncio
        asyncio.create_task(self.background_index_projects(session_id, projects))

        # ── Log to DB ──
        await self._log(db, session_id, self.resume_agent.name, "parse_resume",
            f"Extracted {len(parsed_data.get('skills', []))} skills. Inconsistencies: {len(parsed_data.get('inconsistencies', []))}",
            {"inconsistencies": parsed_data.get("inconsistencies", [])})
        await self._log(db, session_id, self.profiler_agent.name, "create_profile",
            f"Interview plan created for {profile_data.get('career_focus')}.",
            profile_data)

        # Emit session started
        await event_bus.publish(AgentEvent(
            event_type=EventTypes.SESSION_STARTED,
            sender="AgentCoordinator",
            session_id=session_id,
            message=f"Session initialized. All agents ready. Interview pipeline armed for {profile_data.get('career_focus')}.",
            data={"session_id": session_id, "career_focus": profile_data.get("career_focus")},
        ))

        return {
            "session_id": session_id,
            "parsed_resume": parsed_data,
            "candidate_profile": profile_data,
            "status": "ready",
        }

    # ─── Pipeline 2: Get Next Question ───────────────────────────────────────
    async def get_next_question(self, db: Session, session_id: str) -> Dict[str, Any]:
        """Orchestrator → Memory → Questioner — fully event-driven."""
        session = db.query(InterviewSession).filter(InterviewSession.id == session_id).first()
        if not session:
            raise ValueError("Session not found")

        self.ensure_stream(session_id)

        # ── Agent 4: Orchestrator ──
        await self.orchestrator.emit_thinking(
            "Evaluating session progress, recent scores, and phase transitions...",
            session_id=session_id,
        )
        step_details = await self.orchestrator.determine_next_step(db, session_id)
        phase = step_details["phase"]
        difficulty = step_details["difficulty"]
        q_idx = step_details["next_index"]

        await event_bus.publish(AgentEvent(
            event_type=EventTypes.ORCHESTRATOR_STEP,
            sender=self.orchestrator.name,
            session_id=session_id,
            message=(
                f"Phase: {phase} | Difficulty: {difficulty} | "
                f"Q#{q_idx + 1}. "
                f"{'Escalating' if 'hard' in difficulty or 'expert' in difficulty else 'Maintaining'} challenge level."
            ),
            data=step_details,
        ))

        # ── Agent 5: Memory Agent ──
        await self.memory_agent.emit_thinking(
            "Retrieving recent Q&A context, weak topics from memory, and semantically matching candidate projects...",
            session_id=session_id,
        )
        recent_exchanges = self.memory_agent.get_sliding_window_context(db, session_id)
        weak_topics = self.memory_agent.get_failed_concepts(db, session_id)

        similar_projects = []
        if q_idx > 0:
            similar_projects = await self.memory_agent.find_similar_projects(
                db, session_id, phase, limit=1
            )

        # ── Agent 6: Questioner ──
        await self.questioner.emit_thinking(
            f"Formulating {difficulty} question for {phase}. "
            f"Targeting weak spots: {weak_topics[:2] if weak_topics else 'none detected yet'}. "
            f"Contextualizing with {len(similar_projects)} relevant project(s)...",
            session_id=session_id,
        )
        question_data = await self.questioner.generate_main_question(
            profile=session.strategy_json,
            phase=phase,
            difficulty=difficulty,
            weak_topics=weak_topics,
            recent_exchanges=recent_exchanges,
            similar_projects=similar_projects,
            question_index=q_idx,
            session_id=session_id,
        )

        unique_q_id = f"{session_id}_q_{q_idx}"
        question_data["id"] = unique_q_id

        # Save question
        db_q = Question(
            id=unique_q_id,
            session_id=session_id,
            text=question_data["text"],
            topic=question_data["topic"],
            subtopic=question_data["subtopic"],
            difficulty=question_data["difficulty"],
            expected_concepts_json=question_data["expected_concepts"],
            hints_json=question_data["ideal_answer_hints"],
            question_index=q_idx,
            why_generated=question_data.get("why_generated", ""),
        )
        db.add(db_q)
        db.commit()

        await event_bus.publish(AgentEvent(
            event_type=EventTypes.QUESTION_READY,
            sender=self.questioner.name,
            session_id=session_id,
            message=(
                f"Question #{q_idx + 1} ready. Topic: {question_data.get('topic')} / "
                f"{question_data.get('subtopic')}. Difficulty: {difficulty}."
            ),
            data=question_data,
        ))

        await self._log(db, session_id, self.questioner.name, "generate_question",
            f"Q{q_idx + 1}: {question_data.get('topic')} / {question_data.get('subtopic')} ({difficulty})",
            question_data)

        return {
            "session_id": session_id,
            "question": question_data,
            "question_index": q_idx,
            "total_questions": q_idx + 1,
        }

    # ─── Pipeline 3: Submit Answer ────────────────────────────────────────────
    async def submit_candidate_answer(
        self, db: Session, session_id: str, answer_text: str, question_index: int
    ) -> Dict[str, Any]:
        """Evaluator → Weakness → Follow-up — all wired via events."""
        session = db.query(InterviewSession).filter(InterviewSession.id == session_id).first()
        if not session:
            raise ValueError("Session not found")

        self.ensure_stream(session_id)

        questions = sorted(session.questions, key=lambda q: q.question_index)
        current_question = questions[question_index]

        # Emit answer received event
        await event_bus.publish(AgentEvent(
            event_type=EventTypes.ANSWER_RECEIVED,
            sender="Candidate",
            session_id=session_id,
            message=f"Answer received for Q{question_index + 1} ({current_question.topic}). Routing to evaluation pipeline...",
            data={"word_count": len(answer_text.split()), "topic": current_question.topic},
        ))

        # ── Agent 7: Evaluator ──
        await self.evaluator.emit_thinking(
            f"Evaluating answer for '{current_question.topic}'. "
            f"Checking technical accuracy, depth, hallucinations, and trade-off reasoning...",
            session_id=session_id,
        )

        question_dict = {
            "text": current_question.text,
            "topic": current_question.topic,
            "subtopic": current_question.subtopic,
            "difficulty": current_question.difficulty,
            "expected_concepts": current_question.expected_concepts_json,
            "ideal_answer_hints": current_question.hints_json,
        }

        evaluation = await self.evaluator.evaluate_candidate_answer(
            question=question_dict,
            answer=answer_text,
            profile=session.strategy_json,
            session_id=session_id,
        )

        # Write Answer record
        db_answer = Answer(question_id=current_question.id, text=answer_text)
        db.add(db_answer)
        db.commit()
        db.refresh(db_answer)

        # Write Evaluation record
        db_eval = Evaluation(
            answer_id=db_answer.id,
            score_technical=evaluation["scores"].get("technical_accuracy", 70),
            score_clarity=evaluation["scores"].get("clarity", 70),
            score_depth=evaluation["scores"].get("depth", 70),
            score_confidence=evaluation["scores"].get("confidence", 70),
            score_architecture=evaluation["scores"].get("architecture_understanding", 70),
            score_tradeoff=evaluation["scores"].get("tradeoff_reasoning", 70),
            overall_score=evaluation.get("overall_score", 70),
            found_concepts_json=evaluation.get("found_concepts", []),
            weak_concepts_json=evaluation.get("weak_concepts", []),
            strengths=evaluation.get("feedback", {}).get("strengths", ""),
            improvements=evaluation.get("feedback", {}).get("improvements", ""),
            tip=evaluation.get("feedback", {}).get("tip", ""),
        )
        db.add(db_eval)

        await event_bus.publish(AgentEvent(
            event_type=EventTypes.EVALUATION_DONE,
            sender=self.evaluator.name,
            session_id=session_id,
            message=(
                f"Evaluation complete. Score: {evaluation.get('overall_score')}/100. "
                f"Tech accuracy: {evaluation['scores'].get('technical_accuracy')}. "
                f"Hallucinations detected: {len(evaluation.get('hallucinations_detected', []))}."
            ),
            data=evaluation,
        ))

        await self._log(db, session_id, self.evaluator.name, "evaluate_answer",
            f"Score {evaluation.get('overall_score')}% | Hallucinations: {len(evaluation.get('hallucinations_detected', []))}",
            evaluation)

        # ── Agent 8: Weakness Detection ──
        await self.weakness_agent.emit_thinking(
            "Analyzing answer patterns for confidence gaps, shallow understanding, and recurring weak concepts...",
            session_id=session_id,
        )

        all_evals = [evaluation.copy()]
        for q in questions[:question_index]:
            if q.answer and q.answer.evaluation:
                ev = q.answer.evaluation
                all_evals.append({
                    "scores": {
                        "technical_accuracy": ev.score_technical,
                        "clarity": ev.score_clarity,
                        "depth": ev.score_depth,
                        "confidence": ev.score_confidence,
                        "architecture_understanding": ev.score_architecture if ev.score_architecture is not None else 50,
                        "tradeoff_reasoning": ev.score_tradeoff if ev.score_tradeoff is not None else 50,
                    },
                    "overall_score": ev.overall_score,
                    "found_concepts": ev.found_concepts_json,
                    "weak_concepts": ev.weak_concepts_json,
                })

        weakness_diagnosis = await self.weakness_agent.analyze_weakness_patterns(
            db=db, session_id=session_id, recent_evaluations=all_evals
        )

        await event_bus.publish(AgentEvent(
            event_type=EventTypes.WEAKNESS_DIAGNOSED,
            sender=self.weakness_agent.name,
            session_id=session_id,
            message=(
                f"Diagnosis complete. Weak topics: {weakness_diagnosis.get('weak_topics', [])}. "
                f"Confidence gap: {weakness_diagnosis.get('confidence_gap_detected')}. "
                f"Shallow patterns: {weakness_diagnosis.get('shallow_patterns_detected')}."
            ),
            data=weakness_diagnosis,
        ))

        await self._log(db, session_id, self.weakness_agent.name, "diagnose_weaknesses",
            f"Weak: {weakness_diagnosis.get('weak_topics')} | Gap: {weakness_diagnosis.get('confidence_gap_detected')}",
            weakness_diagnosis)

        # Update weakness tracking DB
        for concept in evaluation.get("weak_concepts", []):
            db_weak = db.query(WeaknessTracking).filter(
                WeaknessTracking.session_id == session_id,
                WeaknessTracking.concept == concept,
            ).first()
            if db_weak:
                db_weak.frequency += 1
            else:
                db_weak = WeaknessTracking(session_id=session_id, concept=concept, frequency=1)
                db.add(db_weak)

        db.commit()

        # ── Follow-up: Questioner generates contextual follow-up ──
        await self.questioner.emit_thinking(
            "Generating targeted follow-up based on evaluation score and detected weaknesses...",
            session_id=session_id,
        )
        recent_exchanges = self.memory_agent.get_sliding_window_context(db, session_id)
        followup = await self.questioner.generate_followup_question(
            question=question_dict,
            answer=answer_text,
            evaluation=evaluation,
            recent_exchanges=recent_exchanges,
            session_id=session_id,
        )

        await event_bus.publish(AgentEvent(
            event_type=EventTypes.FOLLOWUP_READY,
            sender=self.questioner.name,
            session_id=session_id,
            message=f"Follow-up generated. Targeting: {followup.get('based_on')}. Type: {followup.get('type')}.",
            data=followup,
        ))

        await self._log(db, session_id, self.questioner.name, "generate_followup",
            f"Follow-up targets {followup.get('based_on')}", followup)

        db_weaknesses = db.query(WeaknessTracking).filter(WeaknessTracking.session_id == session_id).all()
        weakness_map = {w.concept: w.frequency for w in db_weaknesses}

        return {
            "session_id": session_id,
            "evaluation": evaluation,
            "followup": followup,
            "weakness_map": weakness_map,
            "weakness_diagnosis": weakness_diagnosis,
        }

    # ─── Pipeline 4: Session Analytics ───────────────────────────────────────
    async def get_session_feedback_insights(self, db: Session, session_id: str) -> Dict[str, Any]:
        """Analytics Agent synthesizes the full session performance."""
        session = db.query(InterviewSession).filter(InterviewSession.id == session_id).first()
        if not session:
            raise ValueError("Session not found")

        self.ensure_stream(session_id)

        await self.analytics_agent.emit_thinking(
            "Computing session analytics: hiring readiness, velocity trends, skill radar, and learning gaps...",
            session_id=session_id,
        )

        questions = sorted(session.questions, key=lambda q: q.question_index)
        evaluations_list, questions_list, answers_list = [], [], []

        for q in questions:
            questions_list.append({
                "id": q.id, "text": q.text, "topic": q.topic,
                "subtopic": q.subtopic, "difficulty": q.difficulty,
                "why_generated": q.why_generated,
            })
            if q.answer:
                answers_list.append({
                    "text": q.answer.text,
                    "timestamp": q.answer.created_at.isoformat(),
                })
                if q.answer.evaluation:
                    ev = q.answer.evaluation
                    evaluations_list.append({
                        "scores": {
                            "technical_accuracy": ev.score_technical,
                            "clarity": ev.score_clarity,
                            "depth": ev.score_depth,
                            "confidence": ev.score_confidence,
                            "architecture_understanding": ev.score_architecture if ev.score_architecture is not None else 50,
                            "tradeoff_reasoning": ev.score_tradeoff if ev.score_tradeoff is not None else 50,
                        },
                        "overall_score": ev.overall_score,
                        "found_concepts": ev.found_concepts_json,
                        "weak_concepts": ev.weak_concepts_json,
                        "feedback": {
                            "strengths": ev.strengths,
                            "improvements": ev.improvements,
                            "tip": ev.tip,
                        },
                    })

        session_data = {
            "profile": session.strategy_json,
            "questions": questions_list,
            "answers": answers_list,
            "evaluations": evaluations_list,
            "weakness_map": {w.concept: w.frequency for w in session.weaknesses},
        }

        insights = await self.analytics_agent.generate_insights(session_data, session_id=session_id)

        await event_bus.publish(AgentEvent(
            event_type=EventTypes.ANALYTICS_READY,
            sender=self.analytics_agent.name,
            session_id=session_id,
            message=(
                f"Analytics dashboard computed. Hiring readiness: {insights.get('hiring_readiness_score')}%. "
                f"Strongest: {insights.get('strongest_domains')}. "
                f"Velocity: {insights.get('learning_velocity_trend')}."
            ),
            data=insights,
        ))

        await self._log(db, session_id, self.analytics_agent.name, "generate_insights",
            f"Readiness: {insights.get('hiring_readiness_score')}% | Strongest: {insights.get('strongest_domains')}",
            insights)

        # Mark session complete
        session.status = "complete"
        db.commit()

        await event_bus.publish(AgentEvent(
            event_type=EventTypes.SESSION_COMPLETE,
            sender="AgentCoordinator",
            session_id=session_id,
            message="Interview session complete. All agent pipelines deactivated.",
            data={"session_id": session_id},
        ))

        return {
            "session_id": session_id,
            "analytics": insights,
            "weakness_map": session_data["weakness_map"],
            "total_questions": len(questions_list),
            "total_answers": len(answers_list),
        }

    # ─── Helpers ──────────────────────────────────────────────────────────────
    async def _log(
        self, db: Session, session_id: str, agent_name: str, action: str,
        message: str, data: Optional[Dict] = None
    ):
        """Persist agent thought to DB and emit to event bus."""
        await self.memory_agent.log_agent_thought(
            db=db, session_id=session_id, agent_name=agent_name,
            action=action, message=message, data=data,
        )

    async def background_index_projects(self, session_id: str, projects: list):
        """Index candidate projects asynchronously to speed up initial session creation."""
        from database.connection import SessionLocal
        import logging
        logger = logging.getLogger("uvicorn")
        
        db = SessionLocal()
        try:
            if projects:
                import asyncio
                # Limit to top 3 projects to prevent API rate limits and save time
                projects_to_embed = projects[:3]
                
                await self.memory_agent.emit_thinking(
                    f"Generating semantic vector embeddings for {len(projects_to_embed)} candidate projects asynchronously...",
                    session_id=session_id,
                )

                async def process_project(project):
                    name = project.get("name", "")
                    desc = project.get("description", "")
                    tech = project.get("technologies", [])
                    content = f"Project: {name}. Description: {desc}. Tech: {', '.join(tech)}."
                    try:
                        embedding = await self.memory_agent.get_embedding(content, session_id=session_id)
                    except Exception as e:
                        logger.error(f"Failed to generate embedding for project {name}: {e}")
                        embedding = [0.0] * 768
                    return {
                        "content": content,
                        "embedding": embedding,
                        "meta": {"name": name, "technologies": tech}
                    }

                tasks = [process_project(p) for p in projects_to_embed]
                results = await asyncio.gather(*tasks)

                for r in results:
                    db_mem = SemanticMemory(
                        session_id=session_id,
                        memory_type="project",
                        content=r["content"],
                        embedding_json=r["embedding"],
                        meta_json=r["meta"]
                    )
                    db.add(db_mem)
                db.commit()

            await event_bus.publish(AgentEvent(
                event_type=EventTypes.MEMORY_STORED,
                sender=self.memory_agent.name,
                session_id=session_id,
                message=f"Indexed {len(projects[:3])} project embeddings into semantic memory.",
                data={"projects_indexed": len(projects[:3])},
            ))
        except Exception as bg_err:
            logger.error(f"Error in background project indexing: {bg_err}")
        finally:
            db.close()
