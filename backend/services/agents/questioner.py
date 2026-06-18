"""
Adaptive Questioning Agent
Generates technical questions, expected concepts, and targeted follow-up questions.
"""
from typing import Dict, Any, List, Optional
from services.agents.base import BaseAgent

class QuestionerAgent(BaseAgent):
    def __init__(self):
        super().__init__(
            name="Adaptive Questioning Agent",
            role_description="Formulates targeted, context-aware interview questions and follow-ups based on candidate's knowledge gaps."
        )

    async def generate_main_question(
        self,
        profile: Dict[str, Any],
        phase: str,
        difficulty: str,
        weak_topics: List[str],
        recent_exchanges: List[Dict[str, str]],
        similar_projects: List[Dict[str, Any]],
        question_index: int,
        session_id: Optional[str] = None
    ) -> Dict[str, Any]:
        """Generates a structured technical interview question based on orchestrator parameters."""
        
        project_context = ""
        if similar_projects:
            project_context = f"\nCandidate's resume mentions a related project:\n" + "\n".join(
                [f"- {p['content']}" for p in similar_projects]
            )

        prompt = f"""You are a Lead Engineer interviewing a candidate. 
Generate a technical interview question for the following phase and difficulty.

INTERVIEW PARAMETERS:
- Phase: {phase} (e.g., DSA, System Design, Backend, Frontend, DBMS)
- Difficulty Level: {difficulty} (easy, medium, hard, expert)
- Career Focus: {profile.get('career_focus', 'Full-Stack Engineer')}
- Target Skills: {profile.get('primary_skills', [])}
- Weak Topics Identified: {weak_topics[:3]}
- Question Index: Question #{question_index + 1}
{project_context}

CONVERSATION HISTORY SUMMARY (Avoid repeating these questions):
{recent_exchanges[-3:] if recent_exchanges else 'None'}

Please formulate a deep technical question. If there is a weakness identified (e.g., 'DB normalization', 'FastAPI concurrency'), try to probe around it or related concepts. If a related project is provided, frame the question contextually around their project architecture.

Return ONLY a JSON object with this exact structure:
{{
  "text": "the detailed technical interview question. Be conversational and professional. If contextually relevant, reference their project name.",
  "topic": "the primary subject, e.g. DBMS, System Design, DSA, Python, React",
  "subtopic": "specific subtopic, e.g. Transaction Isolation, Rate Limiting, Dynamic Programming, Async Blocking",
  "difficulty": "easy|medium|hard|expert",
  "expected_concepts": ["concept1", "concept2", "concept3", "concept4"],
  "ideal_answer_hints": ["hint1", "hint2", "hint3"],
  "why_generated": "Reasoning explaining how this question maps to their profile, weakness history, or project validation."
}}
"""
        result = await self.generate_response(prompt, session_id=session_id)
        if not result:
            import random
            fallbacks = {
                "DSA": [
                    "Explain the difference between a hash map and a treemap, and when you would prefer one over the other.",
                    "Describe how you would detect a cycle in a directed graph using depth-first search.",
                    "Discuss the time and space complexity trade-offs of merge sort vs quicksort in practice."
                ],
                "DBMS": [
                    "Explain the trade-offs of using relational vs non-relational database design for high-throughput write operations.",
                    "Explain the difference between optimistic and pessimistic locking, and give an example of when each should be used.",
                    "What are database transactions? Discuss ACID properties and how write-ahead logging (WAL) guarantees durability."
                ],
                "System Design": [
                    "How would you design a rate limiting system for a public API with millions of users?",
                    "Explain how consistent hashing works and why it is useful in designing distributed caching systems.",
                    "Discuss the difference between push-based and pull-based architectures for real-time notification systems."
                ],
                "Backend": [
                    "Explain how you would handle high concurrency and prevent race conditions when processing payments in a microservices backend.",
                    "Discuss the trade-offs between REST, GraphQL, and gRPC for inter-service communication.",
                    "How does connection pooling work, and what happens to the application under load if the pool size is too small or too large?"
                ],
                "Frontend": [
                    "Explain the virtual DOM reconciliation process in React and how key props optimize rendering performance.",
                    "How would you optimize the loading performance of a large-scale single-page application (SPA)?",
                    "Compare client-side rendering (CSR), server-side rendering (SSR), and static site generation (SSG) with respect to SEO and SEO score."
                ],
                "Behavioral": [
                    "Tell me about a challenging technical conflict you had with a team member and how you resolved it.",
                    "Describe a project you worked on where you made a significant architectural mistake. What was the mistake and what did you learn?",
                    "How do you prioritize tasks and keep stakeholders informed when you are running behind schedule on a deadline?"
                ]
            }
            # Clean phase formatting to map to fallback keys
            lookup_phase = phase
            if not lookup_phase or lookup_phase not in fallbacks:
                # Find matching key or default
                matching_keys = [k for k in fallbacks.keys() if lookup_phase and k.lower() in lookup_phase.lower()]
                lookup_phase = matching_keys[0] if matching_keys else "Backend"
            
            selected_text = random.choice(fallbacks[lookup_phase])
            result = {
                "text": selected_text,
                "topic": lookup_phase,
                "subtopic": "Fundamentals",
                "difficulty": difficulty,
                "expected_concepts": ["trade-offs", "performance", "architecture", "scalability"],
                "ideal_answer_hints": ["explain core mechanism", "cite common bottlenecks", "give practical examples"],
                "why_generated": f"Dynamic fallback question generated for {phase} due to LLM response timeout."
            }
        return result

    async def generate_followup_question(
        self,
        question: Dict[str, Any],
        answer: str,
        evaluation: Dict[str, Any],
        recent_exchanges: List[Dict[str, str]],
        session_id: Optional[str] = None
    ) -> Dict[str, Any]:
        """Generates a targeted follow-up question based on the evaluation details of the previous answer."""
        weak_concepts = evaluation.get("weak_concepts", [])
        score = evaluation.get("overall_score", 70)

        prompt = f"""You are a senior technical interviewer following up on a candidate's answer.

ORIGINAL QUESTION: {question.get('text', '')}
CANDIDATE'S ANSWER:
{answer}

EVALUATION SCORE: {score}/100
WEAKNESSES IN ANSWER: {weak_concepts}
STRENGTHS: {evaluation.get('feedback', {}).get('strengths', '')}

Generate ONE targeted, conversational follow-up question.
- If score is low (< 60), ask for clarification or simple concept illustration.
- If score is mid (60-80), probe a missing concept or ask about trade-offs.
- If score is high (> 80), ask about a complex edge case, scaling, or production issues.

Return ONLY a JSON object with this exact structure:
{{
  "text": "the conversational follow-up question probing their answer",
  "type": "clarification | deeper_probe | missing_concept | practical_application",
  "based_on": ["target_concept1", "target_concept2"],
  "difficulty": "clarifying|same|harder"
}}
"""
        result = await self.generate_response(prompt, session_id=session_id)
        if not result:
            result = {
                "text": "Could you elaborate on the specific trade-offs or constraints you would expect when implementing this approach in production?",
                "type": "practical_application",
                "based_on": ["production constraints"],
                "difficulty": "same"
            }
        return result
