import asyncio
import os
import sys
from dotenv import load_dotenv

# Add parent directory/current directory to path to import backend modules
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from services.agents.base import BaseAgent

load_dotenv()

class TestFallbackAgent(BaseAgent):
    def __init__(self):
        super().__init__(
            name="Test Fallback Agent",
            role_description="Agent specifically created to test LLM generation and local fallback mechanics."
        )

async def test_llm():
    agent = TestFallbackAgent()
    print("----------------------------------------")
    print("INTERVIEWIQ AI - FALLBACK AND LLM TESTER")
    print("----------------------------------------")
    print(f"Gemini Key Length: {len(os.getenv('GEMINI_API_KEY', ''))}")
    print(f"Gemini Model: {os.getenv('GEMINI_MODEL', 'gemini-2.5-flash')}")
    print(f"Ollama URL: {os.getenv('OLLAMA_BASE_URL', 'http://localhost:11434/v1')}")
    print(f"Ollama Model: {os.getenv('OLLAMA_MODEL', 'llama3.2')}")
    print("----------------------------------------")

    # Test 1: Generate response (tries Gemini first, falls back to Ollama)
    print("\n[Test 1] Testing prompt response generation...")
    prompt = "Return a JSON object with a single key 'status' equal to 'success' and 'message' equal to 'hello world'."
    try:
        res = await agent.generate_response(prompt)
        print("Success! Response:")
        print(res)
    except Exception as e:
        print(f"Failed to generate response: {e}")

    # Test 2: Test embedding (tries Gemini first, falls back to Ollama)
    print("\n[Test 2] Testing embedding generation...")
    try:
        emb = await agent.get_embedding("Software Engineer candidate with 5 years experience.")
        print(f"Success! Embedding size: {len(emb)}")
        print(f"Preview (first 5 elements): {emb[:5]}")
    except Exception as e:
        print(f"Failed to get embedding: {e}")

    # Test 3: Force Fallback (temporarily clearing Gemini API Key)
    print("\n[Test 3] Testing FORCED Ollama fallback...")
    from services.agents import base
    original_key = base.GEMINI_API_KEY
    base.GEMINI_API_KEY = ""
    try:
        res = await agent.generate_response("Return a JSON object with a single key 'source' equal to 'ollama'.")
        print("Fallback Success! Response:")
        print(res)
    except Exception as e:
        print(f"Forced fallback failed: {e}")
    finally:
        base.GEMINI_API_KEY = original_key

if __name__ == "__main__":
    asyncio.run(test_llm())
