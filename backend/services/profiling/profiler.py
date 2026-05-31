"""
Candidate Profiling Engine — Real Implementation (Gemini-powered)
Builds a structured interview strategy from parsed resume data.
"""
import asyncio
import json
import os
from dotenv import load_dotenv

load_dotenv()

import google.generativeai as genai

genai.configure(api_key=os.getenv("GEMINI_API_KEY", ""))
_model = genai.GenerativeModel(os.getenv("GEMINI_MODEL", "gemini-1.5-flash"))


async def build_candidate_profile(parsed_resume: dict) -> dict:
    """
    Uses Gemini to intelligently profile the candidate:
    - Career focus detection
    - Skill strength estimation
    - Interview strategy generation
    - Personalized summary
    """
    skills = parsed_resume.get("detected_skills", {})
    all_skills = [s for cat in skills.values() for s in cat]
    projects = parsed_resume.get("projects", [])
    work_exp = parsed_resume.get("work_experience", [])
    exp_years = parsed_resume.get("experience_years", 0)
    education = parsed_resume.get("education", "")
    name = parsed_resume.get("candidate_name", "Candidate")

    prompt = f"""You are a senior technical recruiter AI. Analyze this candidate profile and return a JSON object for interview personalization.

CANDIDATE DATA:
Name: {name}
Experience: {exp_years} years
Education: {education}
Skills: {json.dumps(skills)}
Projects: {json.dumps([p.get('name','') + ': ' + p.get('description','') for p in projects[:3]])}
Work History: {json.dumps([w.get('role','') + ' at ' + w.get('company','') for w in work_exp[:3]])}

Return ONLY valid JSON (no markdown, no explanation):
{{
  "career_focus": "one of: Backend Engineer | Frontend Engineer | Full-Stack Engineer | ML/AI Engineer | DevOps Engineer | Data Engineer | Mobile Engineer",
  "experience_level": "one of: Fresher | Junior | Mid-Level | Senior | Staff/Principal",
  "primary_skills": ["top 5 skills most relevant to their career focus"],
  "skill_strengths": {{
    "<skill_name>": <float 0.0-1.0>
  }},
  "interview_strategy": {{
    "difficulty": "one of: beginner | intermediate | advanced | expert",
    "domains": ["list of 4 technical domains to focus on based on their background"],
    "tone": "one of: encouraging | professional | challenging"
  }},
  "recommended_topics": ["list of 6 specific interview topics tailored to this candidate"],
  "ai_confidence_score": <float 0.75-0.99>,
  "profile_tags": ["3-5 short tags describing the candidate"],
  "summary": "2-3 sentence professional summary of this candidate's profile and interview readiness"
}}

Rules:
- skill_strengths: include 6 skills with realistic strength scores based on their actual experience
- recommended_topics: be specific to their actual skills (e.g. 'React Hooks' not just 'React')
- experience_level: Fresher=0 yrs, Junior=1-2, Mid-Level=3-5, Senior=6-9, Staff=10+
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
        print(f"[Profiler] Gemini error: {e}")
        return _fallback_profile(parsed_resume)


def _fallback_profile(parsed: dict) -> dict:
    skills = parsed.get("detected_skills", {})
    all_skills = [s for cat in skills.values() for s in cat]
    exp = parsed.get("experience_years", 1)
    level = "Junior" if exp <= 2 else "Mid-Level" if exp <= 5 else "Senior"
    return {
        "career_focus": "Full-Stack Engineer",
        "experience_level": level,
        "primary_skills": all_skills[:5],
        "skill_strengths": {s: 0.7 for s in all_skills[:6]},
        "interview_strategy": {"difficulty": "intermediate", "domains": ["System Design", "DSA", "Python", "APIs"], "tone": "professional"},
        "recommended_topics": ["Data Structures", "System Design", "APIs", "Databases", "Problem Solving", "Code Quality"],
        "ai_confidence_score": 0.75,
        "profile_tags": ["FullStack", "Backend"],
        "summary": f"Candidate with {exp} years of experience. Profile built from resume skills.",
    }
