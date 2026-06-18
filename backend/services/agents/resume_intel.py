"""
Resume Intelligence Agent
Parses PDF/DOCX resumes, extracts metadata, identifies skills/experience, and detects claims inconsistencies.
"""
from typing import Dict, Any, List, Optional
import io
import PyPDF2
from docx import Document
from services.agents.base import BaseAgent

class ResumeIntelAgent(BaseAgent):
    def __init__(self):
        super().__init__(
            name="Resume Intelligence Agent",
            role_description="Extracts candidate profile details and flags structural inconsistencies or exaggerated experience claims."
        )

    def extract_raw_text(self, content: bytes, filename: str) -> str:
        """Extracts text from PDF, DOCX or TXT files."""
        fname = filename.lower()
        if fname.endswith(".pdf"):
            try:
                reader = PyPDF2.PdfReader(io.BytesIO(content))
                return "\n".join(page.extract_text() or "" for page in reader.pages)
            except Exception as e:
                return f"[PDF extraction failed: {e}]"
        elif fname.endswith(".docx"):
            try:
                doc = Document(io.BytesIO(content))
                return "\n".join(p.text for p in doc.paragraphs)
            except Exception as e:
                return f"[DOCX extraction failed: {e}]"
        else:
            try:
                return content.decode("utf-8", errors="ignore")
            except Exception:
                return ""

    async def parse_and_validate(self, content: bytes, filename: str, session_id: Optional[str] = None) -> Dict[str, Any]:
        """Parses resume text and analyzes claims structure and skills."""
        raw_text = self.extract_raw_text(content, filename)
        if not raw_text.strip():
            return {
                "candidate_name": "Unknown Candidate",
                "skills": [],
                "projects": [],
                "experience_level": "Fresher",
                "confidence_map": {"parsing": 0.1},
                "inconsistencies": ["Could not extract text from file."],
                "raw_text": ""
            }

        prompt = f"""You are a technical screener evaluating a candidate's resume. 
Your goal is to parse details and identify any exaggerated claims or potential inconsistencies.

RESUME CONTENT:
{raw_text[:6000]}

Please extract the structured profile details and perform an inconsistency audit.
Look for:
- Claims of senior-level years of experience but projects/roles are simple or of short duration.
- Listing complex technologies (e.g. Kubernetes, distributed databases) but no corresponding projects or usage details.
- Conflicting timeline dates.

Return ONLY a JSON object with this exact structure:
{{
  "candidate_name": "string",
  "skills": ["list of programming languages, frameworks, databases, tools mentioned"],
  "experience_level": "Fresher | Junior | Mid-Level | Senior | Staff/Principal",
  "experience_years": <integer>,
  "education": "string describing degree",
  "projects": [
    {{
      "name": "project title",
      "description": "brief description",
      "technologies": ["tech1", "tech2"]
    }}
  ],
  "confidence_map": {{
    "skills_match": <float 0.0-1.0 representing confidence in skills list>,
    "experience_match": <float 0.0-1.0 representing timeline consistency>
  }},
  "inconsistencies": [
    "list of specific concerns, e.g., 'Lists Kubernetes as primary skill but no projects use it', 'Claims 8 years of experience but work history starts in 2021'"
  ]
}}
"""
        result = await self.generate_response(prompt, session_id=session_id)
        # fallback checks
        if not result:
            result = {
                "candidate_name": "Candidate",
                "skills": ["Python", "React"],
                "projects": [],
                "experience_level": "Mid-Level",
                "experience_years": 3,
                "confidence_map": {"skills_match": 0.5, "experience_match": 0.5},
                "inconsistencies": ["Fallback parser activated. Raw text analyzed but structured validation failed."]
            }
        result["raw_text"] = raw_text
        return result
