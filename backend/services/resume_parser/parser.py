"""
Resume Parser — Real Implementation
Extracts text from PDF/DOCX, then uses Gemini to structure skills, projects, experience.
"""
import asyncio
import json
import os
import io
from dotenv import load_dotenv

load_dotenv()

import google.generativeai as genai

genai.configure(api_key=os.getenv("GEMINI_API_KEY", ""))
_model = genai.GenerativeModel(os.getenv("GEMINI_MODEL", "gemini-2.5-flash"))


def _extract_text(content: bytes, filename: str) -> str:
    """Extract raw text from PDF, DOCX, or TXT."""
    fname = filename.lower()

    if fname.endswith(".pdf"):
        try:
            import PyPDF2
            reader = PyPDF2.PdfReader(io.BytesIO(content))
            return "\n".join(page.extract_text() or "" for page in reader.pages)
        except Exception as e:
            return f"[PDF extraction failed: {e}]"

    elif fname.endswith(".docx"):
        try:
            from docx import Document
            doc = Document(io.BytesIO(content))
            return "\n".join(p.text for p in doc.paragraphs)
        except Exception as e:
            return f"[DOCX extraction failed: {e}]"

    else:
        try:
            return content.decode("utf-8", errors="ignore")
        except Exception:
            return ""


async def parse_resume(content: bytes, filename: str) -> dict:
    """
    Real resume parser: extract text → Gemini structured extraction.
    Returns standardized dict with detected_skills, projects, experience_years, etc.
    """
    raw_text = _extract_text(content, filename)

    if not raw_text.strip():
        return _fallback(filename, len(content))

    prompt = f"""You are an expert technical recruiter AI. Analyze this resume and return a JSON object.

RESUME TEXT:
{raw_text[:6000]}

Return ONLY valid JSON with this exact schema (no markdown, no explanation):
{{
  "candidate_name": "string",
  "detected_skills": {{
    "languages": ["list of programming languages"],
    "frontend": ["list of frontend technologies"],
    "backend": ["list of backend technologies"],
    "databases": ["list of databases"],
    "cloud": ["list of cloud/devops tools"],
    "ml": ["list of ML/AI technologies"],
    "tools": ["list of developer tools"]
  }},
  "experience_years": <integer 0-20>,
  "education": "highest degree and field",
  "projects": [
    {{
      "name": "project name",
      "description": "1-2 sentence description",
      "technologies": ["tech1", "tech2"],
      "impact": "measurable outcome if mentioned"
    }}
  ],
  "work_experience": [
    {{
      "company": "company name",
      "role": "job title",
      "duration": "e.g. 2 years"
    }}
  ],
  "parsing_confidence": <float 0.0-1.0>
}}

Rules:
- Only include skills actually mentioned in the resume
- experience_years should be total years of professional experience (0 if student/fresher)
- Include up to 4 projects
- parsing_confidence: how confident you are in extraction (0.95 if clear resume, lower if messy)
"""

    try:
        loop = asyncio.get_event_loop()
        response = await loop.run_in_executor(
            None, lambda: _model.generate_content(prompt)
        )
        text = response.text.strip()
        # Strip markdown code fences if present
        if text.startswith("```"):
            text = text.split("```")[1]
            if text.startswith("json"):
                text = text[4:]
        parsed = json.loads(text)
        parsed["filename"] = filename
        parsed["raw_text_length"] = len(raw_text)
        return parsed
    except Exception as e:
        print(f"[ResumeParser] Gemini error: {e}")
        return _fallback(filename, len(content))


def _fallback(filename: str, size: int) -> dict:
    return {
        "filename": filename,
        "candidate_name": "Unknown",
        "detected_skills": {
            "languages": ["Python", "JavaScript"],
            "frontend": ["React"],
            "backend": ["FastAPI"],
            "databases": ["PostgreSQL"],
            "cloud": ["Docker"],
            "ml": [],
            "tools": ["Git"],
        },
        "experience_years": 1,
        "education": "Computer Science",
        "projects": [],
        "work_experience": [],
        "raw_text_length": size,
        "parsing_confidence": 0.3,
        "error": "Gemini parsing failed — using fallback",
    }
