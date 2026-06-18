"""
Interview Orchestrator Agent
Acts as the central coordination brain. Controls interview phases, scaling, and transitions.
"""
from typing import Dict, Any, List
from sqlalchemy.orm import Session
from models.models import InterviewSession, Question, Evaluation
from services.agents.base import BaseAgent
from services.agents.memory import MemoryAgent

class OrchestratorAgent(BaseAgent):
    def __init__(self):
        super().__init__(
            name="Interview Orchestrator",
            role_description="Manages the global interview lifecycle, coordinates other agents, and adjusts pacing and difficulty."
        )
        self.memory_agent = MemoryAgent()

    async def determine_next_step(self, db: Session, session_id: str) -> Dict[str, Any]:
        """
        Runs reasoning to determine:
        1. Current active phase (DSA, System Design, etc.)
        2. Difficulty escalation or de-escalation
        3. Next topic/concept to focus on
        """
        session = db.query(InterviewSession).filter(InterviewSession.id == session_id).first()
        if not session:
            return {"phase": "Intro", "difficulty": "medium", "action": "start"}

        questions = session.questions
        num_asked = len(questions)
        
        # Calculate recent scores to determine scaling
        recent_evals = []
        for q in sorted(questions, key=lambda x: x.question_index):
            if q.answer and q.answer.evaluation:
                recent_evals.append(q.answer.evaluation.overall_score)
                
        avg_recent_score = sum(recent_evals[-2:]) / len(recent_evals[-2:]) if len(recent_evals) >= 2 else (recent_evals[0] if recent_evals else 70)
        
        # Check current phase index based on roadmap
        strategy = session.strategy_json
        roadmap = strategy.get("roadmap", {})
        phases = roadmap.get("order", ["DSA", "Backend", "System Design", "Frontend"])
        
        # Phase progression: mapping questions to phases (e.g. 2-3 questions per phase)
        phase_index = min(num_asked // 3, len(phases) - 1)
        current_phase = phases[phase_index]
        
        # Adjust difficulty based on performance
        current_diff = strategy.get("recommended_difficulty", "intermediate")
        if avg_recent_score > 82:
            new_diff = "hard" if current_diff == "medium" or current_diff == "intermediate" else "expert"
            adjustment_msg = f"Candidate scored {avg_recent_score:.1f}% recently. Escalating difficulty to {new_diff}."
        elif avg_recent_score < 55:
            new_diff = "easy" if current_diff == "medium" or current_diff == "intermediate" else "medium"
            adjustment_msg = f"Candidate struggled (score {avg_recent_score:.1f}%). De-escalating difficulty to {new_diff}."
        else:
            new_diff = "medium" if current_diff == "intermediate" else current_diff
            adjustment_msg = "Performance is stable. Maintaining difficulty level."

        # Logging the Orchestrator reasoning
        await self.memory_agent.log_agent_thought(
            db=db,
            session_id=session_id,
            agent_name=self.name,
            action="evaluate_lifecycle",
            message=f"Analyzing session progress. Qs asked: {num_asked}. Phase: {current_phase}. {adjustment_msg}",
            data={
                "avg_recent_score": avg_recent_score,
                "current_phase": current_phase,
                "target_difficulty": new_diff,
                "phases_roadmap": phases
            }
        )
        
        return {
            "phase": current_phase,
            "difficulty": new_diff,
            "next_index": num_asked,
            "should_complete": num_asked >= 10
        }
