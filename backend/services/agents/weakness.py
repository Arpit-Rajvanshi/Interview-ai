"""
Weakness Detection Agent
Tracks recurring weak areas, concept frequencies, confidence gaps, and shallow patterns.
"""
from typing import Dict, Any, List
from sqlalchemy.orm import Session
from models.models import WeaknessTracking, Evaluation
from services.agents.base import BaseAgent

class WeaknessAgent(BaseAgent):
    def __init__(self):
        super().__init__(
            name="Weakness Detection Agent",
            role_description="Identifies knowledge deficiencies and builds concept-frequency difficulty mappings."
        )

    async def analyze_weakness_patterns(
        self,
        db: Session,
        session_id: str,
        recent_evaluations: List[Dict[str, Any]]
    ) -> Dict[str, Any]:
        """Analyzes recent evaluation results to flag recurring weaknesses and confidence gaps."""
        
        # Compile all weaknesses and scores
        all_weak_concepts = []
        scores = []
        confidence_scores = []
        depth_scores = []

        for ev in recent_evaluations:
            all_weak_concepts.extend(ev.get("weak_concepts", []))
            scores.append(ev.get("overall_score", 70))
            scores_dict = ev.get("scores", {})
            confidence_scores.append(scores_dict.get("confidence", 70))
            depth_scores.append(scores_dict.get("depth", 70))

        # Check for confidence gaps: high confidence score, but low technical accuracy/depth
        # Or shallow understanding: high clarity, but very low depth
        confidence_gaps = []
        shallow_patterns = []

        for idx, ev in enumerate(recent_evaluations):
            scores_dict = ev.get("scores", {})
            tech = scores_dict.get("technical_accuracy", 70)
            conf = scores_dict.get("confidence", 70)
            dep = scores_dict.get("depth", 70)
            clar = scores_dict.get("clarity", 70)
            
            if conf - tech > 25:
                confidence_gaps.append(f"Answer #{idx+1} had high confidence ({conf}) but low technical accuracy ({tech}).")
            if clar - dep > 25:
                shallow_patterns.append(f"Answer #{idx+1} was clear ({clar}) but lacked technical depth ({dep}).")

        # Query existing weaknesses in DB
        db_weaknesses = db.query(WeaknessTracking).filter(
            WeaknessTracking.session_id == session_id
        ).all()
        
        db_weakness_map = {w.concept: w.frequency for w in db_weaknesses}

        # Format prompt to Gemini to synthesize and label weak topics
        prompt = f"""You are a technical diagnostic system. Analyze these candidate performance metrics and identify the root knowledge gaps.

METRICS:
- Recent Scores: {scores}
- Recent Weak Concepts: {all_weak_concepts}
- Current Weakness Map: {db_weakness_map}
- Confidence Gaps: {confidence_gaps}
- Shallow Patterns: {shallow_patterns}

Synthesize these into a structured list of weak topics. Focus on identifying core conceptual flaws (e.g., 'DB isolation levels' rather than just 'SQL').

Return ONLY a JSON object with this exact structure:
{{
  "weak_topics": ["list of synthesized weak topics"],
  "confidence_gap_detected": <true|false>,
  "shallow_patterns_detected": <true|false>,
  "diagnostic_summary": "1-2 sentence diagnostic analysis of candidate's technical limitations."
}}
"""
        result = await self.generate_response(prompt, session_id=session_id)
        if not result:
            # Fallback
            result = {
                "weak_topics": list(set(all_weak_concepts))[:4],
                "confidence_gap_detected": len(confidence_gaps) > 0,
                "shallow_patterns_detected": len(shallow_patterns) > 0,
                "diagnostic_summary": "Fallback diagnostic completed. Multiple concept flaws identified."
            }
        return result
