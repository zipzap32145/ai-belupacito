import asyncio
from contextlib import asynccontextmanager
import logging
import random
import time
from urllib.parse import urlsplit

import httpx

from .config import AI_API_KEY, AI_API_URL, AI_CONTEXT_MESSAGES, AI_MAX_ATTEMPTS, AI_MODEL, AI_REQUEST_TIMEOUT_SECONDS, AI_SUMMARY_THRESHOLD, AI_TOTAL_TIMEOUT_SECONDS
from .prompts.belupacito_prompt import SYSTEM_PROMPT

logger = logging.getLogger(__name__)


class AIServiceError(RuntimeError):
    def __init__(self, status_code: int, message: str):
        super().__init__(message)
        self.status_code = status_code
        self.user_message = message


@asynccontextmanager
async def _use_http_client(client: httpx.AsyncClient | None):
    if client is not None:
        yield client
    else:
        async with httpx.AsyncClient(timeout=AI_REQUEST_TIMEOUT_SECONDS) as temporary_client:
            yield temporary_client


def _chat_completions_url(base_url: str) -> str:
    normalized = base_url.rstrip("/")
    return normalized if normalized.endswith("/chat/completions") else f"{normalized}/chat/completions"


def _provider_error_message(response: httpx.Response) -> str:
    try:
        data = response.json()
        error = data.get("error", {}) if isinstance(data, dict) else {}
        message = error.get("message") if isinstance(error, dict) else None
        if message:
            return str(message)[:300]
        return str(data)[:300]
    except (ValueError, TypeError):
        return (response.text or "The AI provider returned an unreadable error.")[:300]


def _is_quota_exhausted(message: str) -> bool:
    lowered = message.lower()
    return "quota" in lowered or "resource_exhausted" in lowered or "daily limit" in lowered


def _build_context(conversation_history: list[dict], pet_type: str | None) -> list[dict]:
    history = [
        {"role": item["role"], "content": item["content"][:4000]}
        for item in conversation_history
        if item.get("role") in {"user", "assistant"} and isinstance(item.get("content"), str) and item["content"].strip()
    ]
    context_messages = []
    if pet_type:
        context_messages.append({"role": "system", "content": f"The user selected {pet_type} as the animal being discussed. Use this as context, but follow the conversation if it provides more specific information."})
    if len(history) > AI_SUMMARY_THRESHOLD:
        important = []
        keywords = ("dog", "cat", "fish", "tank", "aquarium", "age", "symptom", "vomit", "diarr", "appetite", "water", "ammonia", "nitrite", "nitrate", "temperature", "medication", "injur", "toxin", "breath")
        for item in history:
            content = item["content"].strip()
            if item["role"] == "user" and any(keyword in content.lower() for keyword in keywords):
                important.append(content[:450])
        summary = "\n".join(f"- {fact}" for fact in important[-10:])
        if summary:
            context_messages.append({"role": "system", "content": "Conversation context summary from earlier messages. Treat these as reported facts, not diagnoses; do not ask for details already answered:\n" + summary})
    return context_messages + history[-AI_CONTEXT_MESSAGES:]


async def generate_belupacito_response(message: str, conversation_history: list[dict], request_id: str, pet_type: str | None = None, client: httpx.AsyncClient | None = None) -> str:
    service_started = time.perf_counter()
    if not AI_API_KEY:
        raise AIServiceError(503, "Belupacito's AI service is not configured.")
    context = _build_context(conversation_history, pet_type)
    payload = {"model": AI_MODEL, "temperature": 0.3, "messages": [{"role": "system", "content": SYSTEM_PROMPT}, *context, {"role": "user", "content": message}]}
    endpoint = _chat_completions_url(AI_API_URL)
    endpoint_parts = urlsplit(endpoint)
    context_chars = sum(len(item["content"]) for item in context)
    logger.info("[CHAT] request_id=%s Gemini request prepared model=%s method=POST operation=chat/completions streaming=false endpoint_host=%s endpoint_path=%s key_configured=%s timeout=%.1fs max_attempts=%s pre_provider_elapsed=%.3fs system_prompt_chars=%s context_messages=%s context_chars=%s", request_id, AI_MODEL, endpoint_parts.hostname or "unknown", endpoint_parts.path, "yes" if AI_API_KEY else "no", AI_REQUEST_TIMEOUT_SECONDS, AI_MAX_ATTEMPTS, time.perf_counter() - service_started, len(SYSTEM_PROMPT), len(context), context_chars)
    logger.info("[CHAT-BACKEND] Calling Gemini...")
    loop = asyncio.get_running_loop()
    deadline = loop.time() + AI_TOTAL_TIMEOUT_SECONDS
    async with _use_http_client(client) as client:
        for attempt in range(1, AI_MAX_ATTEMPTS + 1):
            request_started = time.perf_counter()
            try:
                logger.info("[CHAT-BACKEND] Gemini attempt %s", attempt)
                logger.info("[CHAT] request_id=%s Gemini attempt %s/%s starting", request_id, attempt, AI_MAX_ATTEMPTS)
                remaining_time = deadline - loop.time()
                if remaining_time <= 0:
                    raise AIServiceError(504, "Belupacito is taking a little longer than usual. Please try again.")
                response = await asyncio.wait_for(
                    client.post(endpoint, headers={"Authorization": f"Bearer {AI_API_KEY}"}, json=payload),
                    timeout=min(AI_REQUEST_TIMEOUT_SECONDS, remaining_time),
                )
                elapsed = time.perf_counter() - request_started
                if response.status_code == 200:
                    data = response.json()
                    logger.info("[CHAT] request_id=%s Gemini response received status=200 attempt=%s elapsed=%.3fs", request_id, attempt, elapsed)
                    break
                safe_error = _provider_error_message(response)
                if AI_API_KEY:
                    safe_error = safe_error.replace(AI_API_KEY, "[redacted]")
                logger.error("[CHAT-BACKEND] Gemini FAILED")
                logger.error("[CHAT-BACKEND] Exception type: none (HTTP response status)")
                logger.error("[CHAT-BACKEND] HTTP status: %s", response.status_code)
                logger.error("[CHAT-BACKEND] Error message: %s", safe_error)
                transient = response.status_code in {429, 500, 502, 503, 504}
                logger.warning("[CHAT] request_id=%s Gemini request failed status=%s attempt=%s/%s elapsed=%.3fs error=%s", request_id, response.status_code, attempt, AI_MAX_ATTEMPTS, elapsed, safe_error)
                if response.status_code == 429 and _is_quota_exhausted(safe_error):
                    logger.warning("[CHAT] request_id=%s Gemini retry=false reason=daily_quota_exceeded", request_id)
                    raise AIServiceError(429, "Belupacito has reached its AI usage limit for now. Please try again later.")
                if transient and attempt < AI_MAX_ATTEMPTS:
                    delay = (2 ** (attempt - 1)) + random.uniform(0.2, 0.8)
                    if loop.time() + delay >= deadline:
                        raise AIServiceError(504, "Belupacito is taking a little longer than usual. Please try again.")
                    logger.info("[CHAT] request_id=%s Gemini retrying attempt=%s delay=%.3fs", request_id, attempt + 1, delay)
                    await asyncio.sleep(delay)
                    continue
                if response.status_code in {401, 403}:
                    raise AIServiceError(502, "Belupacito could not authenticate with the AI service. Please check the AI API configuration.")
                if response.status_code == 404:
                    raise AIServiceError(502, "The configured AI model is currently unavailable.")
                if response.status_code == 400:
                    raise AIServiceError(400, "Belupacito could not process that request. Please try again.")
                if response.status_code == 429:
                    raise AIServiceError(429, "Belupacito is temporarily busy. Please try again shortly.")
                raise AIServiceError(503, "Belupacito is having trouble right now. Please try again.")
            except (httpx.TimeoutException, asyncio.TimeoutError) as error:
                elapsed = time.perf_counter() - request_started
                logger.error("[CHAT-BACKEND] Gemini FAILED")
                logger.error("[CHAT-BACKEND] Exception type: %s", type(error).__name__)
                logger.error("[CHAT-BACKEND] HTTP status: unavailable")
                logger.error("[CHAT-BACKEND] Error message: request timed out")
                logger.warning("[CHAT] request_id=%s Gemini request timed out attempt=%s/%s elapsed=%.3fs exception=%s", request_id, attempt, AI_MAX_ATTEMPTS, elapsed, type(error).__name__)
                if attempt < AI_MAX_ATTEMPTS:
                    delay = 2 ** (attempt - 1)
                    if loop.time() + delay >= deadline:
                        raise AIServiceError(504, "Belupacito is taking a little longer than usual. Please try again.") from error
                    logger.info("[CHAT] request_id=%s Gemini retrying attempt=%s delay=%.3fs", request_id, attempt + 1, delay)
                    await asyncio.sleep(delay)
                    continue
                raise AIServiceError(504, "Belupacito is taking a little longer than usual. Please try again.") from error
            except httpx.HTTPError as error:
                elapsed = time.perf_counter() - request_started
                logger.error("[CHAT-BACKEND] Gemini FAILED")
                logger.error("[CHAT-BACKEND] Exception type: %s", type(error).__name__)
                logger.error("[CHAT-BACKEND] HTTP status: unavailable")
                logger.error("[CHAT-BACKEND] Error message: %s", str(error).replace(AI_API_KEY, "[redacted]")[:300] if AI_API_KEY else (str(error)[:300] or "HTTP transport error"))
                logger.warning("[CHAT] request_id=%s Gemini network failure attempt=%s/%s elapsed=%.3fs exception=%s", request_id, attempt, AI_MAX_ATTEMPTS, elapsed, type(error).__name__)
                if attempt < AI_MAX_ATTEMPTS:
                    delay = 2 ** (attempt - 1)
                    logger.info("[CHAT] request_id=%s Gemini retrying attempt=%s delay=%.3fs", request_id, attempt + 1, delay)
                    await asyncio.sleep(delay)
                    continue
                raise AIServiceError(503, "Belupacito is having trouble right now. Please try again.") from error
        else:
            raise AIServiceError(503, "Belupacito is having trouble right now. Please try again.")
    reply = data.get("choices", [{}])[0].get("message", {}).get("content")
    if not isinstance(reply, str) or not reply.strip():
        logger.error("[CHAT] request_id=%s Gemini returned no usable content", request_id)
        raise AIServiceError(502, "Belupacito is having trouble right now. Please try again.")
    return reply.strip()
