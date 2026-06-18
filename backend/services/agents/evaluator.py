"""
Technical Evaluation Agent
Evaluates candidate answers, detects hallucinations, and scores architectural trade-offs.
"""
from typing import Dict, Any, List, Optional
from services.agents.base import BaseAgent

class EvaluatorAgent(BaseAgent):
    def __init__(self):
        super().__init__(
            name="Technical Evaluation Agent",
            role_description="Performs multi-dimensional evaluation of answers, flags hallucinated claims, and evaluates architectural understanding."
        )

    async def evaluate_candidate_answer(
        self,
        question: Dict[str, Any],
        answer: str,
        profile: Dict[str, Any],
        session_id: Optional[str] = None
    ) -> Dict[str, Any]:
        """Evaluates the candidate's answer across 6 dimensions, flags hallucinations, and generates feedback."""
        expected = question.get("expected_concepts", [])
        hints = question.get("ideal_answer_hints", [])
        difficulty = question.get("difficulty", "medium")

        prompt = f"""You are a Principal Engineer conducting a technical interview.
Evaluate the candidate's answer to the question below.

QUESTION: {question.get('text', '')}
PHASE/TOPIC: {question.get('topic', '')} ({question.get('subtopic', '')})
EXPECTED CONCEPTS: {expected}
IDEAL HINTS: {hints}
QUESTION DIFFICULTY: {difficulty}

CANDIDATE'S ANSWER:
{answer}

Please conduct a detailed evaluation. Check specifically for:
1. Hallucinated or incorrect claims: Did they make up technologies, libraries, or architectural behaviors that are false?
2. Architecture understanding: Do they grasp how components connect?
3. Trade-off reasoning: Do they explain why they chose a solution and what the downsides are?

Return ONLY a JSON object with this exact structure:
{{
  "scores": {{
    "technical_accuracy": <int 0-100>,
    "depth": <int 0-100>,
    "clarity": <int 0-100>,
    "confidence": <int 0-100>,
    "architecture_understanding": <int 0-100>,
    "tradeoff_reasoning": <int 0-100>
  }},
  "overall_score": <int 0-100>,
  "found_concepts": ["concepts candidate correctly covered"],
  "weak_concepts": ["concepts missing or incorrect"],
  "hallucinations_detected": [
    "list of incorrect or fabricated technical claims, or empty list if none"
  ],
  "feedback": {{
    "strengths": "Brief summary of what they did well.",
    "improvements": "Brief summary of gaps, errors or hallucinations.",
    "tip": "Specific, actionable tip for improving this topic."
  }},
  "learning_recommendations": [
    "2-3 specific learning resources or concepts to study to bridge this gap"
  ]
}}
"""
        result = await self.generate_response(prompt, session_id=session_id)
        if not result:
            result = {
                "scores": {
                    "technical_accuracy": 50,
                    "depth": 50,
                    "clarity": 60,
                    "confidence": 60,
                    "architecture_understanding": 50,
                    "tradeoff_reasoning": 40
                },
                "overall_score": 50,
                "found_concepts": [],
                "weak_concepts": expected[:2],
                "hallucinations_detected": [],
                "feedback": {
                    "strengths": "Submitted response was received.",
                    "improvements": "Evaluation response timed out. Standard scoring applied.",
                    "tip": "Try explaining with concrete diagrams or step-by-step logic."
                },
                "learning_recommendations": ["Review fundamentals of the topic."]
            }
        return result
