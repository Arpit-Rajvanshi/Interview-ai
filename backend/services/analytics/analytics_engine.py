"""Analytics Engine - Pipeline Stage 6"""
import asyncio
import random
from datetime import datetime, timedelta


async def get_session_analytics(session: dict) -> dict:
    """Compute per-session analytics from evaluations."""
    await asyncio.sleep(0.3)

    evaluations = session.get("evaluations", [])
    if not evaluations:
        return {"status": "no_data", "message": "Complete at least one answer to see analytics."}

    avg_scores = {
        "technical_accuracy": 0,
        "clarity": 0,
        "depth": 0,
        "confidence": 0,
    }

    for ev in evaluations:
        for k in avg_scores:
            avg_scores[k] += ev.get("scores", {}).get(k, 0)

    n = len(evaluations)
    avg_scores = {k: round(v / n) for k, v in avg_scores.items()}
    overall = round(sum(avg_scores.values()) / len(avg_scores))

    top_weaknesses = sorted(
        session.get("weakness_map", {}).items(),
        key=lambda x: x[1],
        reverse=True,
    )[:5]

    return {
        "average_scores": avg_scores,
        "overall_score": overall,
        "top_weaknesses": [{"concept": k, "frequency": v} for k, v in top_weaknesses],
        "questions_answered": n,
        "performance_grade": _grade(overall),
        "improvement_areas": [w[0] for w in top_weaknesses[:3]],
    }


async def get_dashboard_analytics() -> dict:
    """Returns rich analytics data for the main dashboard."""
    await asyncio.sleep(0.2)

    # Realistic mock data for demo dashboard
    return {
        "radar_chart": {
            "React": random.randint(62, 88),
            "DBMS": random.randint(55, 82),
            "DSA": random.randint(48, 75),
            "System Design": random.randint(58, 80),
            "Communication": random.randint(70, 92),
            "Python": random.randint(65, 90),
            "FastAPI": random.randint(60, 85),
        },
        "score_trend": _generate_score_trend(),
        "weakness_heatmap": _generate_weakness_heatmap(),
        "time_per_question": _generate_time_metrics(),
        "confidence_tracking": _generate_confidence_tracking(),
        "topic_performance": _generate_topic_performance(),
        "improvement_summary": {
            "sessions_completed": random.randint(3, 12),
            "avg_improvement": f"+{random.randint(8, 22)}%",
            "strongest_topic": random.choice(["React", "Python", "System Design"]),
            "needs_focus": random.choice(["Reconciliation", "Dynamic Programming", "CAP Theorem"]),
            "ai_recommendation": "Focus on System Design fundamentals and DSA patterns. Your React and Python skills are above average.",
        },
        "session_stats": {
            "total_sessions": random.randint(5, 15),
            "total_questions": random.randint(40, 120),
            "avg_session_score": random.randint(68, 84),
            "best_score": random.randint(85, 96),
        },
    }


def _grade(score: int) -> str:
    if score >= 90: return "Excellent"
    if score >= 78: return "Strong"
    if score >= 65: return "Developing"
    if score >= 50: return "Needs Work"
    return "Beginner"


def _generate_score_trend():
    base = 58
    trend = []
    for i in range(10):
        base += random.randint(-3, 8)
        base = max(45, min(95, base))
        trend.append({
            "session": i + 1,
            "score": base,
            "date": (datetime.now() - timedelta(days=(10-i)*3)).strftime("%b %d"),
        })
    return trend


def _generate_weakness_heatmap():
    topics = ["React Hooks", "Reconciliation", "DB Indexing", "CAP Theorem",
              "Dynamic Programming", "System Scale", "Async Python", "GraphQL"]
    return [{"topic": t, "intensity": random.randint(20, 90)} for t in topics]


def _generate_time_metrics():
    questions = ["React VD", "SQL Joins", "GIL Python", "URL Design", "DP Basics"]
    return [{"question": q, "avg_seconds": random.randint(45, 180)} for q in questions]


def _generate_confidence_tracking():
    return [{"session": i+1, "confidence": random.randint(55, 92)} for i in range(8)]


def _generate_topic_performance():
    topics = ["React", "Python", "SQL", "System Design", "DSA", "FastAPI"]
    return [{"topic": t, "score": random.randint(55, 90), "questions": random.randint(3, 8)} for t in topics]
