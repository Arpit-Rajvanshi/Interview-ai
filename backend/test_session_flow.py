"""
Integration test script for the InterviewIQ multi-agent session flow.
"""
import urllib.request
import json
import os
import uuid
import sys
import time

sys.stdout.reconfigure(encoding="utf-8")

RESUME_PATH = r"d:\Across\InterviewIQ\Arpit Rajvanshi.pdf"
BASE_URL = "http://localhost:8000/api/v1"

def make_post_request(url, payload):
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=data,
        headers={"Content-Type": "application/json"},
        method="POST"
    )
    with urllib.request.urlopen(req, timeout=120) as resp:
        return json.loads(resp.read().decode("utf-8"))

def make_get_request(url):
    req = urllib.request.Request(url, method="GET")
    with urllib.request.urlopen(req, timeout=120) as resp:
        return json.loads(resp.read().decode("utf-8"))

def run_flow():
    # 1. Upload Resume
    print("🚀 Stage 1: Uploading Resume...")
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
        f"{BASE_URL}/upload-resume",
        data=body,
        headers={"Content-Type": f"multipart/form-data; boundary={boundary}"},
        method="POST"
    )
    with urllib.request.urlopen(req, timeout=120) as resp:
        upload_res = json.loads(resp.read().decode("utf-8"))

    session_id = upload_res["session_id"]
    print(f"✅ Resume uploaded. Session Created: {session_id}")
    time.sleep(1)

    # 2. Generate Question
    print("\n🚀 Stage 2: Orchestrator + Questioner Agents generating question...")
    q_res = make_post_request(
        f"{BASE_URL}/generate-question",
        {"session_id": session_id}
    )
    question = q_res["question"]
    print(f"✅ Question Received (Topic: {question['topic']}):")
    print(f"   '{question['text']}'")
    time.sleep(1)

    # 3. Submit Answer
    print("\n🚀 Stage 3: Submitting Answer and triggering Evaluator + Weakness agents...")
    answer_text = "I would implement a Distributed Rate Limiter using Redis token bucket or sliding window log algorithms, storing user limits as Redis hashes. For scaling, I would partition rate limit counters across Redis cluster nodes using consistent hashing, and handle failovers with Redis Sentinel or clustering replicas."
    ans_res = make_post_request(
        f"{BASE_URL}/submit-answer",
        {
            "session_id": session_id,
            "answer": answer_text,
            "question_index": 0
        }
    )
    eval_data = ans_res["evaluation"]
    print(f"✅ Evaluation Complete (Score: {eval_data['overall_score']}/100):")
    print(f"   Accuracy score: {eval_data['scores']['technical_accuracy']}%")
    print(f"   Hallucinations : {eval_data.get('hallucinations_detected', 'None')}")
    print(f"   Follow-up      : '{ans_res['followup']['text']}'")
    time.sleep(1)

    # 4. Read Agent Logs
    print("\n🚀 Stage 4: Reading Agent Chain-of-Thought logs...")
    logs = make_get_request(f"{BASE_URL}/session/{session_id}/agent-logs")
    print("=" * 65)
    print("  🤖 AGENT COOPERATION LOGS")
    print("=" * 65)
    for log in logs:
        print(f"  [{log['agent_name']}] - {log['action'].upper()}")
        print(f"  Thought: {log['message']}")
        print("-" * 65)
    print()

    # 5. Fetch Feedback Insights
    print("🚀 Stage 5: Analytics Agent generating final report...")
    feedback = make_get_request(f"{BASE_URL}/session-feedback/{session_id}")
    analytics = feedback["analytics"]
    print(f"✅ Readiness Score: {analytics.get('hiring_readiness_score')}%")
    print(f"   Strongest Domains: {analytics.get('strongest_domains')}")
    print(f"   Weakest Domains: {analytics.get('weakest_domains')}")
    print(f"   Recommendation: {analytics.get('dashboard_summary')}")
    print("\n🎉 Full Multi-Agent Session Flow Test Completed Successfully!")

if __name__ == "__main__":
    try:
        run_flow()
    except Exception as e:
        print(f"❌ Error during test: {e}")
