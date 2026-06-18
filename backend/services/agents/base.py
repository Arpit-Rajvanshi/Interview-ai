"""
Base Agent classes and inter-agent communication infrastructure.
Provides BaseAgent with integrated EventBus publishing on every action.

LLM Provider Strategy:
  Primary  → Google Gemini (via google-generativeai)
  Fallback → Ollama       (via OpenAI-compatible REST at localhost:11434)

Fallback triggers on any Gemini exception — most commonly:
  - 429 Resource Exhausted (quota / rate limit)
  - Network timeouts
  - Invalid API key
"""
from typing import Dict, Any, List, Optional
import os
import json
import asyncio
import logging
import google.generativeai as genai
from openai import OpenAI          # Ollama speaks OpenAI protocol
from dotenv import load_dotenv

load_dotenv()

logger = logging.getLogger(__name__)

# ── Gemini config ─────────────────────────────────────────────────────────────
GEMINI_API_KEY    = os.getenv("GEMINI_API_KEY", "")
GEMINI_MODEL_NAME = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
genai.configure(api_key=GEMINI_API_KEY)

# ── Ollama config ─────────────────────────────────────────────────────────────
OLLAMA_BASE_URL    = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434/v1")
OLLAMA_MODEL       = os.getenv("OLLAMA_MODEL", "llama3.2")
OLLAMA_EMBED_MODEL = os.getenv("OLLAMA_EMBED_MODEL", "nomic-embed-text")
# Ollama's OpenAI-compat endpoint does not need a real key
_ollama_client = OpenAI(base_url=OLLAMA_BASE_URL, api_key="ollama")

# ── Errors that indicate Gemini quota / availability issues ───────────────────
_QUOTA_SIGNALS = (
    "quota", "rate", "limit", "exhausted",
    "429", "resource_exhausted", "resourceexhausted",
    "too many", "unavailable", "overloaded",
)

def _is_quota_error(exc: Exception) -> bool:
    msg = str(exc).lower()
    return any(sig in msg for sig in _QUOTA_SIGNALS)


import time
_GEMINI_BLOCKED_UNTIL = 0.0

def is_gemini_blocked() -> bool:
    global _GEMINI_BLOCKED_UNTIL
    return time.time() < _GEMINI_BLOCKED_UNTIL

def disable_gemini_temp(duration_seconds: float = 300.0):
    global _GEMINI_BLOCKED_UNTIL
    _GEMINI_BLOCKED_UNTIL = time.time() + duration_seconds
    logger.warning(f"Gemini API disabled temporarily via circuit breaker for {duration_seconds}s.")



class BaseAgent:
    """Abstract base class for all specialized AI agents."""

    def __init__(self, name: str, role_description: str):
        self.name = name
        self.role_description = role_description
        self.model = genai.GenerativeModel(GEMINI_MODEL_NAME)
        self.embedding_model = "models/gemini-embedding-001"
        # Import lazily to avoid circular imports
        self._event_bus = None

    @property
    def event_bus(self):
        if self._event_bus is None:
            from services.agents.event_bus import event_bus
            self._event_bus = event_bus
        return self._event_bus

    async def emit(
        self,
        event_type: str,
        message: str,
        data: Dict[str, Any],
        session_id: Optional[str] = None,
    ):
        """Publish an event from this agent to the event bus."""
        from services.agents.event_bus import AgentEvent
        event = AgentEvent(
            event_type=event_type,
            sender=self.name,
            data=data,
            session_id=session_id,
            message=message,
        )
        await self.event_bus.publish(event)

    async def emit_thinking(self, message: str, session_id: Optional[str] = None, extra: Optional[Dict] = None):
        """Convenience method to emit an 'agent_thinking' event for the UI."""
        from services.agents.event_bus import EventTypes
        await self.emit(
            EventTypes.AGENT_THINKING,
            message=message,
            data={"agent": self.name, **(extra or {})},
            session_id=session_id,
        )

    async def generate_response(
        self,
        prompt: str,
        schema: Optional[Dict[str, Any]] = None,
        session_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Generate a JSON response using the LLM.
        Tries Gemini first; falls back to Ollama on quota / API errors.
        """
        json_instruction = (
            "\nReturn ONLY a valid JSON object. "
            "Do NOT wrap in markdown code fences. "
            "Do not include explanation text outside the JSON."
        )
        full_prompt = prompt + json_instruction

        # ── 1. Try Gemini ──────────────────────────────────────────────────
        gemini_error = None
        if GEMINI_API_KEY and not is_gemini_blocked():
            max_retries = 2
            for attempt in range(max_retries):
                try:
                    loop = asyncio.get_running_loop()
                    response = await loop.run_in_executor(
                        None, lambda: self.model.generate_content(full_prompt)
                    )
                    text = self._strip_fences(response.text.strip())
                    result = json.loads(text)
                    logger.debug(f"[{self.name}] Gemini OK")
                    return result
                except Exception as exc:
                    gemini_error = exc
                    if isinstance(exc, json.JSONDecodeError):
                        logger.warning(
                            f"[{self.name}] Gemini succeeded but returned malformed JSON content. "
                            f"Error: {exc}. Attempt {attempt + 1}/{max_retries}."
                        )
                        if attempt < max_retries - 1:
                            wait_time = 1.0 * (attempt + 1)
                            logger.info(f"[{self.name}] Gemini failed ({type(exc).__name__}). Retrying in {wait_time}s... (Attempt {attempt + 1}/{max_retries})")
                            await asyncio.sleep(wait_time)
                    else:
                        # Non-JSON errors like quota/network/auth: fail instantly and trip circuit breaker!
                        disable_gemini_temp(300.0)
                        logger.warning(
                            f"[{self.name}] Gemini API failed with non-JSON error ({type(exc).__name__}: {exc}). "
                            f"Tripping circuit breaker for 5 minutes and falling back to Ollama."
                        )
                        if session_id:
                            try:
                                await self.emit_thinking(
                                    f"⚠️ Gemini failed ({type(exc).__name__}). Falling back to local Ollama ({OLLAMA_MODEL}) model...",
                                    session_id=session_id
                                )
                            except Exception as emit_err:
                                logger.error(f"Failed to emit thinking event: {emit_err}")
                        break

        # ── 2. Fallback: Ollama ────────────────────────────────────────────
        try:
            actual_model = OLLAMA_MODEL
            try:
                import httpx
                # Auto-detect available models from local Ollama if the requested one might be missing
                resp = httpx.get(f"{OLLAMA_BASE_URL.rsplit('/', 1)[0]}/api/tags", timeout=3.0)
                if resp.status_code == 200:
                    local_models = [m["name"] for m in resp.json().get("models", [])]
                    if local_models:
                        # Filter out embedding models for chat completions
                        chat_models = [m for m in local_models if "embed" not in m.lower()]
                        # If configured model is not found in the list, use a smart match or the first chat model
                        if OLLAMA_MODEL not in local_models and f"{OLLAMA_MODEL}:latest" not in local_models:
                            # Try to match prefix
                            prefix = OLLAMA_MODEL.split(":")[0]
                            matched = [m for m in chat_models if m.startswith(prefix)]
                            if matched:
                                actual_model = matched[0]
                            elif chat_models:
                                actual_model = chat_models[0]
                            else:
                                actual_model = local_models[0]
                            logger.info(f"[{self.name}] Configured Ollama model '{OLLAMA_MODEL}' not found. Auto-detected '{actual_model}' from local list: {local_models}")
            except Exception as detect_err:
                logger.debug(f"[{self.name}] Failed to auto-detect local Ollama models: {detect_err}")

            loop = asyncio.get_running_loop()
            completion = await loop.run_in_executor(
                None,
                lambda: _ollama_client.chat.completions.create(
                    model=actual_model,
                    messages=[
                        {
                            "role": "system",
                            "content": (
                                "You are a precise JSON API. "
                                "Always respond with a single valid JSON object. "
                                "Never include markdown fences or explanation text."
                            ),
                        },
                        {"role": "user", "content": full_prompt},
                    ],
                    temperature=0.3,
                )
            )
            text = self._strip_fences(
                completion.choices[0].message.content.strip()
            )
            result = json.loads(text)
            logger.info(f"[{self.name}] Ollama fallback succeeded using model '{actual_model}'.")
            return result
        except Exception as ollama_exc:
            logger.error(
                f"[{self.name}] Ollama also failed: {ollama_exc}. "
                f"Gemini error was: {gemini_error}"
            )
            return {}

    @staticmethod
    def _strip_fences(text: str) -> str:
        """Remove markdown code fences and extract JSON blocks robustly from surrounding text."""
        # Clean potential markdown block fences
        cleaned = text.strip()
        
        # Look for the bounds of JSON objects or arrays
        start_obj = cleaned.find("{")
        start_arr = cleaned.find("[")
        
        start = -1
        end = -1
        if start_obj != -1 and (start_arr == -1 or start_obj < start_arr):
            start = start_obj
            end = cleaned.rfind("}")
        elif start_arr != -1:
            start = start_arr
            end = cleaned.rfind("]")
            
        if start != -1 and end != -1 and end > start:
            cleaned = cleaned[start : end + 1].strip()
            
        # Clean again if fences are somehow nested inside
        if cleaned.startswith("```"):
            parts = cleaned.split("```")
            inner = parts[1] if len(parts) > 1 else cleaned
            if inner.startswith("json"):
                inner = inner[4:]
            cleaned = inner.strip()
            
        return cleaned

    async def get_embedding(self, text: str, session_id: Optional[str] = None) -> List[float]:
        """
        Generate a semantic embedding vector.
        Tries Gemini Embedding first; falls back to Ollama (nomic-embed-text).
        """
        if not text.strip():
            return [0.0] * 768

        # ── 1. Try Gemini Embedding ────────────────────────────────────────
        if GEMINI_API_KEY and not is_gemini_blocked():
            try:
                loop = asyncio.get_running_loop()
                result = await loop.run_in_executor(
                    None,
                    lambda: genai.embed_content(
                        model=self.embedding_model,
                        content=text,
                        task_type="retrieval_document",
                    ),
                )
                embedding = result["embedding"]
                if len(embedding) < 768:
                    embedding = embedding + [0.0] * (768 - len(embedding))
                elif len(embedding) > 768:
                    embedding = embedding[:768]
                return embedding
            except Exception as exc:
                disable_gemini_temp(300.0)
                logger.warning(
                    f"[{self.name}] Gemini embedding failed ({exc}). "
                    f"Tripping circuit breaker and falling back to Ollama embed ({OLLAMA_EMBED_MODEL})...."
                )
                if session_id:
                    try:
                        await self.emit_thinking(
                            f"⚠️ Gemini embedding failed. Falling back to local Ollama ({OLLAMA_EMBED_MODEL}) embedding...",
                            session_id=session_id
                        )
                    except Exception as emit_err:
                        logger.error(f"Failed to emit thinking event: {emit_err}")

        # ── 2. Fallback: Ollama /api/embeddings ───────────────────────────
        import httpx
        try:
            loop = asyncio.get_running_loop()
            def _call_ollama_embed():
                embed_model = OLLAMA_EMBED_MODEL
                try:
                    resp = httpx.get(f"{OLLAMA_BASE_URL.rsplit('/', 1)[0]}/api/tags", timeout=3.0)
                    if resp.status_code == 200:
                        local_models = [m["name"] for m in resp.json().get("models", [])]
                        if local_models and embed_model not in local_models and f"{embed_model}:latest" not in local_models:
                            # Use chat model or first available model if embedding model is not pulled
                            if OLLAMA_MODEL in local_models:
                                embed_model = OLLAMA_MODEL
                            elif f"{OLLAMA_MODEL}:latest" in local_models:
                                embed_model = f"{OLLAMA_MODEL}:latest"
                            else:
                                embed_model = local_models[0]
                            logger.info(f"[{self.name}] Embedding model '{OLLAMA_EMBED_MODEL}' not found. Using '{embed_model}' as backup.")
                except Exception as detect_err:
                    logger.debug(f"Failed to detect local embedding model: {detect_err}")

                resp = httpx.post(
                    f"{OLLAMA_BASE_URL.rsplit('/', 1)[0]}/api/embeddings",
                    json={"model": embed_model, "prompt": text},
                    timeout=30.0,
                )
                resp.raise_for_status()
                return resp.json()["embedding"]

            embedding = await loop.run_in_executor(None, _call_ollama_embed)
            # Pad or truncate to 768 to match Gemini embedding size
            if len(embedding) < 768:
                embedding = embedding + [0.0] * (768 - len(embedding))
            elif len(embedding) > 768:
                embedding = embedding[:768]
            logger.info(f"[{self.name}] Ollama embedding fallback succeeded.")
            return embedding
        except Exception as ollama_exc:
            logger.error(f"[{self.name}] Ollama embedding also failed: {ollama_exc}")
            return [0.0] * 768

    def calculate_similarity(self, vec1: List[float], vec2: List[float]) -> float:
        """Calculate cosine similarity between two vector embeddings."""
        if not vec1 or not vec2 or len(vec1) != len(vec2):
            return 0.0

        dot_product = sum(a * b for a, b in zip(vec1, vec2))
        norm_a = sum(a * a for a in vec1) ** 0.5
        norm_b = sum(b * b for b in vec2) ** 0.5

        if norm_a == 0.0 or norm_b == 0.0:
            return 0.0

        return dot_product / (norm_a * norm_b)
