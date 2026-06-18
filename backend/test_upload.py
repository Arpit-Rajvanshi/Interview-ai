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

    print("=" * 65)
    print("  🧬 MULTI-AGENT CANDIDATE ANALYSIS & AUDIT")
    print("=" * 65)
    print(f"  Candidate Name : {parsed.get('candidate_name', 'Unknown')}")
    print(f"  Career Focus   : {profile['career_focus']}")
    print(f"  Experience     : {profile['experience_level']} ({parsed.get('experience_years', 0)} years)")
    print(f"  Target Diff    : {profile['recommended_difficulty'].upper()}")
    print()
    print("  ⚠️  Claims Inconsistency Audit:")
    inconsistencies = parsed.get("inconsistencies", [])
    if inconsistencies:
        for inc in inconsistencies:
            print(f"    • [FLAG] {inc}")
    else:
        print("    • No major claims or timeline inconsistencies flagged.")
    print()
    print("  📌 Planned Interview Roadmap:")
    roadmap = profile.get("roadmap", {})
    print(f"    Progression   : {roadmap.get('description', '')}")
    print(f"    Phase Order   : {' → '.join(roadmap.get('order', []))}")
    print()
    print("  ⚡ Initial Skill Estimates:")
    for skill, score in profile.get("skill_confidence_scores", {}).items():
        val = float(score)
        bar = "█" * int(val * 20) + "░" * (20 - int(val * 20))
        print(f"    {skill:<18} {bar} {round(val * 100)}%")
    print()
    print("  📁 Extracted Skills:")
    print(f"    {', '.join(parsed.get('skills', []))}")
    print()
    print("  🏗️  Semantic Project Memory Index:")
    for proj in parsed.get("projects", []):
        print(f"    • {proj['name']}")
        print(f"      Tech: {', '.join(proj.get('technologies', []))}")
    print()
    print("=" * 65)
    print(f"  ✅ Status: {data['status'].upper()}")
    print("  👉 Open http://localhost:5173/upload to see it in the UI!")
    print("=" * 65)

except Exception as e:
    print(f"❌ Error: {e}")

