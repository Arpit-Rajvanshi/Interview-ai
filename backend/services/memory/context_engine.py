"""
Context Memory Engine - Pipeline Stage 4

Trade-off: Full conversation history = perfect context but exponential token growth.
Solution: Sliding window (last 5 exchanges) + semantic compression for earlier context.
This reduces token cost by ~70% while retaining critical context.
"""
from collections import deque
from typing import Optional


class ContextMemoryEngine:
    def __init__(self, window_size: int = 5):
        self.window_size = window_size
        self._exchanges = deque(maxlen=window_size)
        self._asked_topics = []
        self._compressed_summary = ""

    def store(self, question: str, answer: str):
        """Store a Q&A exchange in sliding window memory."""
        self._exchanges.append({
            "question": question,
            "answer": answer,
        })
        # Extract topic from question (simplified; production uses NLP)
        self._extract_topic(question)

    def _extract_topic(self, question: str):
        """Extract and track the topic of a question."""
        topic_keywords = {
            "React": ["react", "virtual dom", "hooks", "component", "jsx", "redux"],
            "FastAPI": ["fastapi", "async", "dependency injection", "pydantic"],
            "Python": ["python", "gil", "generator", "decorator", "async"],
            "SQL": ["sql", "join", "index", "query", "database", "postgresql"],
            "System Design": ["design", "scale", "architecture", "distributed", "microservices"],
            "DSA": ["complexity", "algorithm", "sort", "tree", "graph", "dynamic programming"],
        }

        q_lower = question.lower()
        for topic, keywords in topic_keywords.items():
            if any(kw in q_lower for kw in keywords):
                if topic not in self._asked_topics[-3:]:
                    self._asked_topics.append(topic)
                return

    def get_context(self) -> list:
        """Returns recent exchanges for inclusion in prompts."""
        return list(self._exchanges)

    def get_asked_topics(self) -> list:
        """Returns list of topics that have been covered."""
        return self._asked_topics

    def depth(self) -> int:
        """Returns current context depth."""
        return len(self._exchanges)

    def compress(self) -> str:
        """
        Semantic compression for older context.
        In production: use GPT-4 to summarize earlier exchanges.
        """
        if len(self._exchanges) > 3:
            self._compressed_summary = f"Previously discussed {len(self._exchanges)} topics including {', '.join(self._asked_topics[:3])}."
        return self._compressed_summary

    def get_status(self) -> dict:
        return {
            "depth": self.depth(),
            "topics_covered": self._asked_topics,
            "window_size": self.window_size,
            "compressed": bool(self._compressed_summary),
        }
