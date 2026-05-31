"""
Evaluation Engine — Real Implementation (Gemini-powered)
Multi-dimensional answer evaluation: technical accuracy, clarity, depth, confidence.
"""
import asyncio
import json
import os
from dotenv import load_dotenv

load_dotenv()

import google.generativeai as genai

genai.configure(api_key=os.getenv("GEMINI_API_KEY", ""))
_model = genai.GenerativeModel(os.getenv("GEMINI_MODEL", "gemini-1.5-flash"))


async def evaluate_answer(question: dict, answer: str, profile: dict) -> dict:
    """
    Real LLM-based evaluation across 4 dimensions:
    - Technical Accuracy: correctness of concepts
    - Clarity: how well-structured and clear
    - Depth: how thorough and detailed
    - Confidence: tone and certainty (inferred from text)
    """
    if not answer.strip():
        return _empty_eval()

    exp_level = profile.get("experience_level", "Mid-Level")
    expected = question.get("expected_concepts", [])
    hints = question.get("ideal_answer_hints", [])

    prompt = f"""You are an expert technical interviewer evaluating a candidate's answer.

QUESTION: {question.get('text', '')}
TOPIC: {question.get('topic', '')} / {question.get('subtopic', '')}
DIFFICULTY: {question.get('difficulty', 'medium')}
CANDIDATE LEVEL: {exp_level}

EXPECTED CONCEPTS IN IDEAL ANSWER: {', '.join(expected)}
IDEAL ANSWER HINTS: {', '.join(hints)}

CANDIDATE'S ANSWER:
{answer[:1500]}

Evaluate the answer and return ONLY valid JSON (no markdown):
{{
  "scores": {{
    "technical_accuracy": <int 0-100>,
    "clarity": <int 0-100>,
    "depth": <int 0-100>,
    "confidence": <int 0-100>
  }},
  "overall_score": <int 0-100>,
  "found_concepts": ["concepts the candidate correctly covered"],
  "weak_concepts": ["important concepts that were missing or wrong — max 3"],
  "feedback": {{
    "strengths": "1-2 sentences on what was good",
    "improvements": "1-2 sentences on what was missing or wrong",
    "tip": "1 specific actionable tip to improve"
  }},
  "word_count": {len(answer.split())},
  "evaluation_model": "gemini-real"
}}

Scoring rubric (adjust for {exp_level} level):
- technical_accuracy: Are concepts correct? Is terminology right? Are there factual errors?
- clarity: Is it well-structured? Easy to follow? Uses concrete examples?
- depth: Goes beyond surface? Explains mechanisms? Discusses trade-offs?
- confidence: Does the tone suggest strong understanding vs uncertainty?
- overall_score: Weighted average (technical 40%, depth 30%, clarity 20%, confidence 10%)

Be honest and calibrated. A {exp_level} who gives a basic but correct answer should score 60-70.
A {exp_level} who gives a deep, nuanced answer with examples should score 80-95.
"""

    try:
        loop = asyncio.get_event_loop()
        response = await loop.run_in_executor(
            None, lambda: _model.generate_content(prompt)
        )
        text = response.text.strip()
        if text.startswith("```"):
            text = text.split("```")[1]
            if text.startswith("json"):
                text = text[4:]
        result = json.loads(text)
        result["confidence_in_evaluation"] = 0.92
        result["word_count"] = len(answer.split())
        return result
    except Exception as e:
        print(f"[Evaluator] Gemini error: {e}")
        return _fallback_eval(answer, expected)


def _empty_eval() -> dict:
    return {
        "scores": {"technical_accuracy": 0, "clarity": 0, "depth": 0, "confidence": 0},
        "overall_score": 0,
        "found_concepts": [],
        "weak_concepts": [],
        "feedback": {
            "strengths": "No answer provided.",
            "improvements": "Please provide an answer to be evaluated.",
            "tip": "Type your answer in the box and submit.",
        },
        "word_count": 0,
        "evaluation_model": "empty",
        "confidence_in_evaluation": 1.0,
    }


def _fallback_eval(answer: str, expected: list) -> dict:
    words = len(answer.split())
    found = [c for c in expected if c.lower() in answer.lower()]
    score = min(75, 40 + len(found) * 8 + min(words // 10, 15))
    return {
        "scores": {"technical_accuracy": score, "clarity": score + 5, "depth": score - 5, "confidence": 65},
        "overall_score": score,
        "found_concepts": found,
        "weak_concepts": [c for c in expected if c not in found][:3],
        "feedback": {
            "strengths": f"Covered {len(found)} key concepts." if found else "Shows basic understanding.",
            "improvements": "Evaluation service unavailable — manual review recommended.",
            "tip": "Study the topic deeper and add concrete examples.",
        },
        "word_count": words,
        "evaluation_model": "fallback",
        "confidence_in_evaluation": 0.4,
    }
