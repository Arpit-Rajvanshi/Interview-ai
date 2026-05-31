"""
Question Generation Engine — Real Implementation (Gemini-powered)
Generates contextual, adaptive interview questions from candidate profile + memory.
"""
import asyncio
import json
import os
from dotenv import load_dotenv
from services.memory.context_engine import ContextMemoryEngine

load_dotenv()

import google.generativeai as genai

genai.configure(api_key=os.getenv("GEMINI_API_KEY", ""))
_model = genai.GenerativeModel(os.getenv("GEMINI_MODEL", "gemini-1.5-flash"))


async def generate_question(
    profile: dict,
    memory: ContextMemoryEngine,
    weak_topics: list,
    question_index: int,
) -> dict:
    """
    Generates a real, contextual interview question using Gemini.
    Adapts based on: career focus, skill level, weak areas, and conversation history.
    """
    asked = memory.get_asked_topics()
    context = memory.get_context()
    recent_questions = [ex["question"] for ex in context[-3:]] if context else []

    difficulty_map = {
        "Fresher": "easy", "Junior": "easy to medium",
        "Mid-Level": "medium", "Senior": "medium to hard", "Staff/Principal": "hard"
    }
    difficulty = difficulty_map.get(profile.get("experience_level", "Mid-Level"), "medium")

    focus_topic = None
    if weak_topics and question_index % 3 != 0:
        focus_topic = weak_topics[0]

    domains = profile.get("interview_strategy", {}).get("domains", ["DSA", "System Design"])
    primary_skills = profile.get("primary_skills", ["Python"])
    rec_topics = profile.get("recommended_topics", domains)

    prompt = f"""You are a senior technical interviewer at a top tech company.

CANDIDATE PROFILE:
- Career Focus: {profile.get('career_focus', 'Software Engineer')}
- Experience Level: {profile.get('experience_level', 'Mid-Level')}
- Primary Skills: {', '.join(primary_skills[:5])}
- Interview Difficulty: {difficulty}
- Focus Domains: {', '.join(domains[:4])}
- Recommended Topics: {', '.join(rec_topics[:6])}

CONTEXT:
- Question #{question_index + 1} of the session
- Topics already covered: {', '.join(asked[-5:]) if asked else 'None yet'}
- Weak areas detected: {', '.join(weak_topics[:3]) if weak_topics else 'None yet'}
- {"Focus on weak area: " + focus_topic if focus_topic else "Cover a new topic"}
- Recently asked: {json.dumps(recent_questions) if recent_questions else '[]'}

Generate ONE interview question. Return ONLY valid JSON (no markdown):
{{
  "text": "the full interview question text",
  "topic": "the main topic (e.g. React, System Design, Python, DSA)",
  "subtopic": "specific subtopic (e.g. Virtual DOM, Rate Limiting, GIL, Dynamic Programming)",
  "difficulty": "easy|medium|hard",
  "expected_concepts": ["concept1", "concept2", "concept3", "concept4"],
  "ideal_answer_hints": ["hint1", "hint2", "hint3"],
  "why_generated": "a 1-sentence developer explanation of why this specific question was generated (e.g., 'Generated because your resume highlights React experience, and we need to probe your depth in UI rendering concepts.')"
}}

Rules:
- Question must be specific and technical — not generic
- Avoid repeating: {', '.join(recent_questions[:2]) if recent_questions else 'n/a'}
- Match difficulty to experience level
- If weak area exists, probe it with a related but not identical question
- expected_concepts: what a strong answer should mention
- why_generated: explain contextually (e.g. based on resume skills, experience, or previous shallow answers)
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
        q = json.loads(text)
        q["id"] = f"q_{question_index}_{q.get('topic','').lower().replace(' ', '_')}"
        return q
    except Exception as e:
        print(f"[QuestionGen] Gemini error: {e}")
        fallback_q = _fallback_question(question_index, profile)
        fallback_q["why_generated"] = f"Generated based on your general technical profiling for {profile.get('career_focus', 'Software Engineer')}."
        return fallback_q


async def generate_followup(
    question: dict,
    answer: str,
    evaluation: dict,
    memory: ContextMemoryEngine,
) -> dict:
    """
    Generates a real adaptive follow-up question using Gemini,
    based on what was missing or shallow in the answer.
    """
    weak = evaluation.get("weak_concepts", [])
    score = evaluation.get("overall_score", 70)
    feedback = evaluation.get("feedback", {})

    prompt = f"""You are a senior technical interviewer conducting a follow-up.

ORIGINAL QUESTION: {question.get('text', '')}
CANDIDATE'S ANSWER: {answer[:800]}
OVERALL SCORE: {score}/100
WEAK CONCEPTS DETECTED: {', '.join(weak[:3]) if weak else 'None'}
EVALUATION FEEDBACK: {feedback.get('improvements', '')}

Generate ONE targeted follow-up question. Return ONLY valid JSON (no markdown):
{{
  "text": "the follow-up question",
  "type": "one of: clarification | deeper_probe | missing_concept | practical_application",
  "based_on": ["what this follow-up targets"],
  "difficulty": "clarifying|harder|same"
}}

Rules:
- If score < 60: ask for clarification or basic concept explanation
- If score 60-80: probe deeper on a missing concept
- If score > 80: ask for practical application or edge case
- Be conversational, reference their actual answer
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
        return json.loads(text)
    except Exception as e:
        print(f"[FollowUp] Gemini error: {e}")
        concept = weak[0] if weak else question.get("subtopic", "this concept")
        return {
            "text": f"Can you explain {concept} in more detail with a concrete example?",
            "type": "missing_concept",
            "based_on": weak[:2] or ["general depth"],
            "difficulty": "clarifying",
        }


def _fallback_question(idx: int, profile: dict) -> dict:
    fallbacks = [
        {"text": "Explain the difference between a stack and a queue, and give a real-world use case for each.", "topic": "DSA", "subtopic": "Data Structures", "difficulty": "easy", "expected_concepts": ["LIFO", "FIFO", "call stack", "queue"], "ideal_answer_hints": ["LIFO vs FIFO", "call stack example", "printer queue example"]},
        {"text": "What is the difference between SQL and NoSQL databases? When would you choose one over the other?", "topic": "Databases", "subtopic": "SQL vs NoSQL", "difficulty": "medium", "expected_concepts": ["ACID", "schema", "scalability", "use cases"], "ideal_answer_hints": ["ACID properties", "horizontal scaling", "document vs relational"]},
        {"text": "Explain RESTful API design principles. What makes an API truly RESTful?", "topic": "APIs", "subtopic": "REST", "difficulty": "medium", "expected_concepts": ["stateless", "HTTP methods", "resources", "idempotent"], "ideal_answer_hints": ["6 constraints", "HTTP verbs", "resource naming"]},
    ]
    q = fallbacks[idx % len(fallbacks)].copy()
    q["id"] = f"q_{idx}_fallback"
    return q
