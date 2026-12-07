import logging
import time
import uuid
from urllib.parse import urlsplit, urlunsplit

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool

from ..ai_service import AIServiceError, generate_belupacito_response
from ..auth import get_current_user
from ..config import AI_API_KEY, AI_API_URL, AI_MODEL, MAX_MESSAGE_LENGTH
from ..database import get_db
from ..models import Conversation, Message, User, utc_now
from ..schemas import ChatRequest, ChatResponse

router = APIRouter(prefix="/api", tags=["chat"])
logger = logging.getLogger(__name__)


def _conversation_title(message: str, pet_type: str | None) -> str:
    lower = message.lower()
    animal = pet_type or ("dog" if "dog" in lower or "puppy" in lower else "cat" if "cat" in lower or "kitten" in lower else "fish" if "fish" in lower or "aquarium" in lower or "tank" in lower else "pet")
    topics = ("vomit", "diarr", "not eating", "hiding", "gasp", "breath", "scratching", "water", "nutrition", "grooming")
    topic = next((word.title() for word in topics if word in lower), "Care question")
    return f"{animal.title()} - {topic}"[:120]


@router.post("/chat", response_model=ChatResponse)
async def chat(payload: ChatRequest, request: Request, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    request_id = uuid.uuid4().hex[:12]
    request_started = time.perf_counter()
    received_at = getattr(request.state, "chat_received_at", request_started)
    logger.info("[CHAT-BACKEND] /api/chat request received request_id=%s", request_id)
    logger.info("[CHAT] request_id=%s Endpoint entered pre_endpoint_elapsed=%.3fs", request_id, request_started - received_at)
    api_url_parts = urlsplit(AI_API_URL)
    safe_api_url = urlunsplit((api_url_parts.scheme, api_url_parts.hostname or "", api_url_parts.path, "", ""))
    logger.info("[CHAT-BACKEND] API key configured: %s", "true" if bool(AI_API_KEY) else "false")
    logger.info("[CHAT-BACKEND] API URL: %s", safe_api_url)
    logger.info("[CHAT-BACKEND] Model: %s", AI_MODEL)
    message_text = payload.message.strip()
    if not message_text or len(message_text) > MAX_MESSAGE_LENGTH:
        raise HTTPException(status_code=400, detail="Please enter a message up to 2,000 characters.")
    database_started = time.perf_counter()

    def load_conversation_context():
        if payload.conversation_id:
            conversation = db.scalar(select(Conversation).where(Conversation.id == payload.conversation_id, Conversation.user_id == user.id))
            if not conversation:
                raise HTTPException(status_code=404, detail="Conversation not found.")
            history_messages = db.scalars(
                select(Message)
                .where(Message.conversation_id == conversation.id)
                .order_by(Message.created_at.desc(), Message.id.desc())
                .limit(12)
            ).all()
            history = [{"role": item.role, "content": item.content} for item in reversed(history_messages)]
        else:
            conversation = Conversation(user_id=user.id, title=_conversation_title(message_text, payload.pet_type))
            db.add(conversation)
            history = []
        if payload.conversation_id:
            db.rollback()
        return conversation, history

    conversation, history = await run_in_threadpool(load_conversation_context)
    history_chars = sum(len(item["content"]) for item in history)
    logger.info("[CHAT] request_id=%s Database load complete elapsed=%.3fs history_messages=%s history_chars=%s", request_id, time.perf_counter() - database_started, len(history), history_chars)
    ai_started = time.perf_counter()
    try:
        reply = await generate_belupacito_response(message_text, history, request_id, payload.pet_type, request.app.state.ai_client)
    except AIServiceError as error:
        await run_in_threadpool(db.rollback)
        logger.error("[CHAT-BACKEND] Gemini FAILED")
        logger.error("[CHAT-BACKEND] Exception type: %s", type(error).__name__)
        logger.error("[CHAT-BACKEND] HTTP status: %s", error.status_code)
        logger.error("[CHAT-BACKEND] Error message: %s", error.user_message)
        logger.error("[CHAT-BACKEND] Total elapsed: %.3f seconds", time.perf_counter() - request_started)
        logger.error("[CHAT] request_id=%s AI service failed status=%s ai_elapsed=%.3fs endpoint_elapsed=%.3fs", request_id, error.status_code, time.perf_counter() - ai_started, time.perf_counter() - request_started)
        raise HTTPException(status_code=error.status_code, detail=error.user_message) from error
    logger.info("[CHAT-BACKEND] Gemini succeeded")
    logger.info("[CHAT-BACKEND] Gemini elapsed: %.3f seconds", time.perf_counter() - ai_started)
    logger.info("[CHAT] request_id=%s AI service complete elapsed=%.3fs", request_id, time.perf_counter() - ai_started)
    save_started = time.perf_counter()

    def persist_reply():
        db.add(conversation)
        db.flush()
        db.add(Message(conversation_id=conversation.id, role="user", content=message_text))
        db.add(Message(conversation_id=conversation.id, role="assistant", content=reply))
        if conversation.title == "New conversation":
            conversation.title = _conversation_title(message_text, payload.pet_type)
        conversation.updated_at = utc_now()
        db.commit()
        return conversation.id

    try:
        conversation_id = await run_in_threadpool(persist_reply)
    except SQLAlchemyError as error:
        await run_in_threadpool(db.rollback)
        logger.exception("[CHAT] request_id=%s Response received but database save failed total_elapsed=%.3fs", request_id, time.perf_counter() - request_started)
        raise HTTPException(status_code=500, detail="Belupacito received a response but could not save this conversation.") from error
    logger.info("[CHAT] request_id=%s Database save complete elapsed=%.3fs endpoint_total=%.3fs", request_id, time.perf_counter() - save_started, time.perf_counter() - request_started)
    return ChatResponse(reply=reply, conversation_id=conversation_id)
