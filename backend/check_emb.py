import asyncio
import os
import google.generativeai as genai
from dotenv import load_dotenv

load_dotenv()
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
genai.configure(api_key=GEMINI_API_KEY)

async def check():
    res = genai.embed_content(
        model="models/gemini-embedding-001",
        content="hello world",
        task_type="retrieval_document",
    )
    emb = res["embedding"]
    print("Model: models/gemini-embedding-001")
    print("Length:", len(emb))

asyncio.run(check())
