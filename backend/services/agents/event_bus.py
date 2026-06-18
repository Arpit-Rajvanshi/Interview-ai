"""
Agent Event Bus — Inter-Agent Async Communication Layer
=======================================================
Provides a pub/sub event system so agents can broadcast events to each other
and to the SSE stream consumed by the frontend.

Architecture:
    Agent A → publish(event) → EventBus → notify subscribers (Agent B, C, ...)
                                        → push to SSE queue for frontend

This makes the system truly agentic: agents react to each other's outputs
rather than being called sequentially by a hard-coded coordinator.
"""
import asyncio
import json
import datetime
from typing import Dict, Any, List, Callable, Optional, AsyncIterator
from collections import defaultdict
import logging

logger = logging.getLogger(__name__)


class AgentEvent:
    """A message or event dispatched between agents or to the SSE stream."""

    def __init__(
        self,
        event_type: str,
        sender: str,
        data: Dict[str, Any],
        session_id: Optional[str] = None,
        receiver: Optional[str] = None,
        message: str = "",
    ):
        self.event_type = event_type   # e.g. 'resume_parsed', 'profile_built', 'question_ready'
        self.sender = sender            # Agent name
        self.receiver = receiver        # Target agent name, or None for broadcast
        self.data = data
        self.session_id = session_id
        self.message = message
        self.timestamp = datetime.datetime.utcnow().isoformat()

    def to_dict(self) -> Dict[str, Any]:
        return {
            "event_type": self.event_type,
            "sender": self.sender,
            "receiver": self.receiver,
            "session_id": self.session_id,
            "message": self.message,
            "data": self.data,
            "timestamp": self.timestamp,
        }

    def to_sse(self) -> str:
        """Format as Server-Sent Event string."""
        payload = json.dumps(self.to_dict(), default=str)
        return f"data: {payload}\n\n"


class AgentEventBus:
    """
    Global async event bus with:
    - Subscriber callbacks per event type
    - Per-session SSE queues for frontend streaming
    - Async-safe publishing
    """

    def __init__(self):
        # event_type → list of async callable handlers
        self._subscribers: Dict[str, List[Callable]] = defaultdict(list)
        # session_id → asyncio.Queue for SSE streaming
        self._sse_queues: Dict[str, asyncio.Queue] = {}
        self._lock = asyncio.Lock()

    def subscribe(self, event_type: str, handler: Callable):
        """Register an async handler to be called when event_type is published."""
        self._subscribers[event_type].append(handler)
        logger.debug(f"[EventBus] Subscribed {handler.__qualname__} to '{event_type}'")

    async def publish(self, event: AgentEvent):
        """
        Broadcast an event:
        1. Calls all registered subscribers for this event_type
        2. Pushes to the session's SSE queue if one exists
        """
        logger.info(f"[EventBus] {event.sender} → {event.event_type} | {event.message[:80]}")

        # 1. Push to SSE queue
        if event.session_id and event.session_id in self._sse_queues:
            try:
                self._sse_queues[event.session_id].put_nowait(event)
            except asyncio.QueueFull:
                pass  # Drop if queue is full — non-blocking

        # 2. Notify all subscribers for this event type
        handlers = self._subscribers.get(event.event_type, [])
        for handler in handlers:
            try:
                if asyncio.iscoroutinefunction(handler):
                    await handler(event)
                else:
                    handler(event)
            except Exception as e:
                logger.error(f"[EventBus] Handler {handler.__qualname__} error: {e}")

    def open_session_stream(self, session_id: str, maxsize: int = 100) -> asyncio.Queue:
        """Open an SSE queue for a session. Call this before starting the interview."""
        if session_id not in self._sse_queues:
            self._sse_queues[session_id] = asyncio.Queue(maxsize=maxsize)
        return self._sse_queues[session_id]

    def close_session_stream(self, session_id: str):
        """Close and discard the SSE queue when the session ends or client disconnects."""
        self._sse_queues.pop(session_id, None)

    async def stream_session_events(self, session_id: str) -> AsyncIterator[str]:
        """
        Async generator that yields SSE-formatted strings for a given session.
        Yields a heartbeat every 15s to keep the connection alive.
        """
        queue = self.open_session_stream(session_id)
        try:
            while True:
                try:
                    event: AgentEvent = await asyncio.wait_for(queue.get(), timeout=15.0)
                    yield event.to_sse()
                except asyncio.TimeoutError:
                    # Heartbeat to keep connection alive
                    yield f"data: {json.dumps({'event_type': 'heartbeat', 'timestamp': datetime.datetime.utcnow().isoformat()})}\n\n"
        except asyncio.CancelledError:
            pass
        finally:
            self.close_session_stream(session_id)


# ── Singleton global event bus ────────────────────────────────────────────────
event_bus = AgentEventBus()


# ── Standard event type constants ─────────────────────────────────────────────
class EventTypes:
    # Resume pipeline
    RESUME_PARSED       = "resume_parsed"
    PROFILE_BUILT       = "profile_built"
    MEMORY_STORED       = "memory_stored"

    # Interview flow
    ORCHESTRATOR_STEP   = "orchestrator_step"
    QUESTION_READY      = "question_ready"
    ANSWER_RECEIVED     = "answer_received"
    EVALUATION_DONE     = "evaluation_done"
    WEAKNESS_DIAGNOSED  = "weakness_diagnosed"
    FOLLOWUP_READY      = "followup_ready"

    # Session lifecycle
    SESSION_STARTED     = "session_started"
    SESSION_COMPLETE    = "session_complete"
    ANALYTICS_READY     = "analytics_ready"

    # System
    AGENT_THINKING      = "agent_thinking"
    ERROR               = "error"
    HEARTBEAT           = "heartbeat"
