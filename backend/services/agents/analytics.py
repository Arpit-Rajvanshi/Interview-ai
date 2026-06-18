"""
Analytics & Insights Agent
Computes long-term performance trends, readiness scores, and dashboard visualization snapshots.
"""
from typing import Dict, Any, List, Optional
import random
from services.agents.base import BaseAgent

class AnalyticsAgent(BaseAgent):
    def __init__(self):
        super().__init__(
            name="Analytics & Insights Agent",
            role_description="Synthesizes evaluation statistics to output overall readiness scores and learning trend data."
        )

    async def generate_insights(
        self,
        session_data: Dict[str, Any],
        session_id: Optional[str] = None
    ) -> Dict[str, Any]:
        """Runs reasoning on evaluation data to output dashboard statistics and hiring readiness metrics."""
        evaluations = session_data.get("evaluations", [])
        questions = session_data.get("questions", [])
        weakness_map = session_data.get("weakness_map", {})
        profile = session_data.get("profile", {})

        if not evaluations:
            # Empty fallback
            return self._empty_analytics_dashboard()

        scores = [e.get("overall_score", 70) for e in evaluations]
        avg_score = sum(scores) / len(scores)
        best_score = max(scores)

        # Average dimensions
        avg_tech = sum(e.get("scores", {}).get("technical_accuracy", 70) for e in evaluations) / len(evaluations)
        avg_depth = sum(e.get("scores", {}).get("depth", 70) for e in evaluations) / len(evaluations)
        avg_clarity = sum(e.get("scores", {}).get("clarity", 70) for e in evaluations) / len(evaluations)
        avg_conf = sum(e.get("scores", {}).get("confidence", 70) for e in evaluations) / len(evaluations)

        prompt = f"""You are an Analytics Engine. Calculate hiring readiness and skill metrics for a candidate.

DATA SUMMARY:
- Total Questions: {len(questions)}
- Completed Answers: {len(evaluations)}
- Average Overall Score: {avg_score:.1f}%
- Best Score: {best_score}%
- Average Tech Accuracy: {avg_tech:.1f}%
- Average Tech Depth: {avg_depth:.1f}%
- Average Clarity: {avg_clarity:.1f}%
- Average Confidence: {avg_conf:.1f}%
- Weakness Counter: {weakness_map}
- Career Focus Target: {profile.get('career_focus', 'Full-Stack Engineer')}

Generate analytics data suitable for charts and hiring reports.
Calculate a 'hiring_readiness_score' (0-100) representing how ready they are for a FAANG-style interview.
Identify strongest and weakest domains.
Calculate a learning velocity (e.g. '+12%' if score increases over time).

Return ONLY a JSON object with this exact structure:
{{
  "radar_chart": {{
    "React": <int 0-100>,
    "DBMS": <int 0-100>,
    "DSA": <int 0-100>,
    "System Design": <int 0-100>,
    "Communication": <int 0-100>,
    "Python": <int 0-100>,
    "FastAPI": <int 0-100>
  }},
  "hiring_readiness_score": <int 0-100>,
  "strongest_domains": ["domain1", "domain2"],
  "weakest_domains": ["domain1", "domain2"],
  "learning_velocity_trend": "positive | stable | declining",
  "score_improvement_percentage": "string, e.g. +14%",
  "weakness_heatmap": [
    {{ "topic": "concept name", "intensity": <int 0-100> }}
  ],
  "dashboard_summary": "2-3 sentences summarizing the hiring decision recommendation based on this performance."
}}
"""
        result = await self.generate_response(prompt, session_id=session_id)
        if not result:
            result = self._empty_analytics_dashboard()
        return result

    def _empty_analytics_dashboard(self) -> Dict[str, Any]:
        return {
            "radar_chart": {
                "React": 60, "DBMS": 50, "DSA": 55, "System Design": 45,
                "Communication": 70, "Python": 65, "FastAPI": 60
            },
            "hiring_readiness_score": 55,
            "strongest_domains": ["Communication"],
            "weakest_domains": ["System Design"],
            "learning_velocity_trend": "stable",
            "score_improvement_percentage": "+0%",
            "weakness_heatmap": [],
            "dashboard_summary": "Insufficient data. Complete more questions to unlock analytics insights."
        }
