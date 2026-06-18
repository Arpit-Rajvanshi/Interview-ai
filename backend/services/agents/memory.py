"""
Memory & Conversation Agent
Manages short-term context memory, persistent weakness memory, and semantic project memory.
"""
from typing import Dict, Any, List, Optional
import json
from sqlalchemy.orm import Session
from models.models import SemanticMemory, WeaknessTracking, Question, Answer
from services.agents.base import BaseAgent

class MemoryAgent(BaseAgent):
    def __init__(self):
        super().__init__(
            name="Memory & Conversation Agent",
            role_description="Manages short-term sliding window conversational memory, persistent weakness tracking, and semantic search over candidate projects."
        )

    async def store_project_memory(self, db: Session, session_id: str, project_name: str, description: str, technologies: List[str]):
        """Generates embedding for a candidate project and stores it semantically."""
        content = f"Project: {project_name}. Description: {description}. Tech: {', '.join(technologies)}."
        embedding = await self.get_embedding(content)
        
        meta = {"name": project_name, "technologies": technologies}
        
        db_mem = SemanticMemory(
            session_id=session_id,
            memory_type="project",
            content=content,
            embedding_json=embedding,
            meta_json=meta
        )
        db.add(db_mem)
        db.commit()

    async def find_similar_projects(self, db: Session, session_id: str, query: str, limit: int = 2) -> List[Dict[str, Any]]:
        """Queries the database to find semantically related candidate projects."""
        query_embedding = await self.get_embedding(query)
        
        memories = db.query(SemanticMemory).filter(
            SemanticMemory.session_id == session_id,
            SemanticMemory.memory_type == "project"
        ).all()
        
        scored_memories = []
        for mem in memories:
            sim = self.calculate_similarity(query_embedding, mem.embedding_json)
            scored_memories.append((sim, mem))
            
        # Sort by similarity descending
        scored_memories.sort(key=lambda x: x[0], reverse=True)
        
        results = []
        for score, mem in scored_memories[:limit]:
            if score > 0.35:  # Relevance threshold
                results.append({
                    "content": mem.content,
                    "meta": mem.meta_json,
                    "similarity": score
                })
        return results

    def get_sliding_window_context(self, db: Session, session_id: str, limit: int = 5) -> List[Dict[str, str]]:
        """Retrieves the recent sliding window of Q&A exchanges."""
        questions = db.query(Question).filter(Question.session_id == session_id).order_by(Question.question_index.desc()).limit(limit).all()
        questions.reverse()
        
        context = []
        for q in questions:
            ans_text = ""
            if q.answer:
                ans_text = q.answer.text
            context.append({
                "question": q.text,
                "answer": ans_text,
                "topic": q.topic,
                "subtopic": q.subtopic,
                "difficulty": q.difficulty
            })
        return context

    def get_failed_concepts(self, db: Session, session_id: str) -> List[str]:
        """Retrieves concepts that the candidate has previously failed or struggled with."""
        weaknesses = db.query(WeaknessTracking).filter(
            WeaknessTracking.session_id == session_id
        ).order_by(WeaknessTracking.frequency.desc()).all()
        return [w.concept for w in weaknesses]

    async def log_agent_thought(self, db: Session, session_id: str, agent_name: str, action: str, message: str, data: Optional[Dict[str, Any]] = None):
        """Logs the agent's internal thought/reasoning chain or communication to the database."""
        from models.models import AgentLog
        log = AgentLog(
            session_id=session_id,
            agent_name=agent_name,
            action=action,
            message=message,
            data_json=data
        )
        db.add(log)
        db.commit()
