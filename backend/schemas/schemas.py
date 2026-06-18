from pydantic import BaseModel, EmailStr
from typing import List, Dict, Optional, Any
from datetime import datetime

class UserBase(BaseModel):
    email: EmailStr

class UserCreate(UserBase):
    password: str

class UserResponse(UserBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True


class Token(BaseModel):
    access_token: str
    token_type: str


class TokenData(BaseModel):
    email: Optional[str] = None


class ResumeResponse(BaseModel):
    id: int
    filename: str
    parsed_json: Dict[str, Any]
    created_at: datetime

    class Config:
        from_attributes = True


class QuestionPayload(BaseModel):
    session_id: str


class SubmitAnswerPayload(BaseModel):
    session_id: str
    answer: str
    question_index: int


class QuestionResponse(BaseModel):
    id: str
    text: str
    topic: str
    subtopic: str
    difficulty: str
    expected_concepts: List[str]
    ideal_answer_hints: List[str]

    class Config:
        from_attributes = True


class EvaluationFeedback(BaseModel):
    strengths: str
    improvements: str
    tip: str


class EvaluationScores(BaseModel):
    technical_accuracy: int
    clarity: int
    depth: int
    confidence: int
    architecture_understanding: Optional[int] = 50
    tradeoff_reasoning: Optional[int] = 50


class EvaluationResponse(BaseModel):
    scores: EvaluationScores
    overall_score: int
    found_concepts: List[str]
    weak_concepts: List[str]
    feedback: EvaluationFeedback
    word_count: int
    evaluation_model: str

    class Config:
        from_attributes = True
