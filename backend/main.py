"""
InterviewIQ AI - FastAPI Backend
Modular AI Pipeline Architecture

Trade-offs implemented:
- Speed vs Accuracy: Async pipeline with parallel evaluation modules
- Context Retention vs Token Cost: Sliding window memory with semantic compression
- Personalization vs API Cost: Cached skill profiles, batch evaluation
"""

import os
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
import uvicorn

from api.routes import router as api_router
from database.connection import Base, engine

# Initialize database tables
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="InterviewIQ AI",
    description="AI-Powered Technical Interview Intelligence Platform",
    version="1.0.0",
    docs_url="/api/docs",
    redoc_url="/api/redoc",
)

# CORS — configurable via env for production deployments
_default_origins = "http://localhost:5173,http://localhost:3000"
CORS_ORIGINS = os.getenv("CORS_ORIGINS", _default_origins).split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in CORS_ORIGINS],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include all API routes
app.include_router(api_router, prefix="/api/v1")


@app.get("/")
async def health_check():
    return {
        "status": "operational",
        "service": "InterviewIQ AI",
        "version": "1.0.0",
        "pipeline_modules": [
            "resume_parser",
            "candidate_profiling",
            "question_generation",
            "context_memory",
            "evaluation_engine",
            "analytics_engine",
        ],
    }


if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
