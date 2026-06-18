import asyncio
import httpx

async def check():
    url = "http://localhost:11434/api/embeddings"
    # Try nomic-embed-text
    try:
        resp = httpx.post(url, json={"model": "nomic-embed-text", "prompt": "hello world"}, timeout=5.0)
        print("nomic-embed-text status:", resp.status_code)
        if resp.status_code == 200:
            print("nomic-embed-text embedding length:", len(resp.json()["embedding"]))
    except Exception as e:
        print("nomic-embed-text error:", e)

    # List tags
    try:
        tags_resp = httpx.get("http://localhost:11434/api/tags")
        print("Available models:", [m["name"] for m in tags_resp.json().get("models", [])])
    except Exception as e:
        print("tags error:", e)

asyncio.run(check())
