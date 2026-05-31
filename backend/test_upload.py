"""Quick test script to upload Arpit's resume and display parsed results."""
import urllib.request
import json
import os
import uuid
import sys

# Force UTF-8 output on Windows to support Unicode characters
sys.stdout.reconfigure(encoding="utf-8")

RESUME_PATH = r"d:\Across\InterviewIQ\Arpit Rajvanshi.pdf"
URL = "http://localhost:8000/api/v1/upload-resume"

boundary = uuid.uuid4().hex

with open(RESUME_PATH, "rb") as f:
    file_data = f.read()

filename = os.path.basename(RESUME_PATH)
body = (
    f"--{boundary}\r\n"
    f'Content-Disposition: form-data; name="file"; filename="{filename}"\r\n'
    f"Content-Type: application/pdf\r\n\r\n"
).encode() + file_data + f"\r\n--{boundary}--\r\n".encode()

req = urllib.request.Request(
    URL,
    data=body,
    headers={"Content-Type": f"multipart/form-data; boundary={boundary}"},
    method="POST",
)

print("🚀 Uploading Arpit Rajvanshi.pdf to InterviewIQ AI pipeline...\n")

try:
    with urllib.request.urlopen(req, timeout=60) as resp:
        data = json.loads(resp.read())

    print("✅ Upload successful!\n")
    print(f"📋 Session ID: {data['session_id']}\n")

    profile = data["candidate_profile"]
    parsed = data["parsed_resume"]

    print("=" * 55)
    print("  🧬 CANDIDATE PROFILE")
    print("=" * 55)
    print(f"  Career Focus   : {profile['career_focus']}")
    print(f"  Experience     : {profile['experience_level']}")
    print(f"  AI Confidence  : {round(profile['ai_confidence_score'] * 100)}%")
    print(f"  Tags           : {', '.join(profile.get('profile_tags', []))}")
    print()
    print("  📌 Interview Strategy:")
    strat = profile.get("interview_strategy", {})
    print(f"    Difficulty    : {strat.get('difficulty', 'adaptive')}")
    print(f"    Domains       : {', '.join(strat.get('domains', []))}")
    print()
    print("  ⚡ Skill Strengths:")
    for skill, strength in profile.get("skill_strengths", {}).items():
        bar = "█" * int(strength * 20) + "░" * (20 - int(strength * 20))
        print(f"    {skill:<18} {bar} {round(strength * 100)}%")
    print()
    print("  📁 Detected Skills by Category:")
    for cat, skills in parsed.get("detected_skills", {}).items():
        print(f"    {cat:<14} : {', '.join(skills)}")
    print()
    print("  🏗️  Projects Parsed:")
    for proj in parsed.get("projects", []):
        print(f"    • {proj['name']}")
        print(f"      Impact: {proj['impact']}")
    print()
    print("  🤖 AI Summary:")
    print(f"    {profile.get('summary', '')}")
    print()
    print("=" * 55)
    print(f"  ✅ Status: {data['status'].upper()}")
    print("  👉 Open http://localhost:5173/upload to see it in the UI!")
    print("=" * 55)

except Exception as e:
    print(f"❌ Error: {e}")
