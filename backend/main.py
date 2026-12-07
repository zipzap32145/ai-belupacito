import logging
import sys
import time
from contextlib import asynccontextmanager
from pathlib import Path

import httpx
from sqlalchemy import inspect, text
from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles

if __package__ in {None, ""}:
    sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
    from backend.database import Base, engine
    from backend.config import AI_API_KEY, AI_MODEL, AI_REQUEST_TIMEOUT_SECONDS
    from backend.routes.auth_routes import router as auth_router
    from backend.routes.chat_routes import router as chat_router
    from backend.routes.conversation_routes import router as conversation_router
else:
    from .database import Base, engine
    from .config import AI_API_KEY, AI_MODEL, AI_REQUEST_TIMEOUT_SECONDS
    from .routes.auth_routes import router as auth_router
    from .routes.chat_routes import router as chat_router
    from .routes.conversation_routes import router as conversation_router

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)
Base.metadata.create_all(bind=engine)
with engine.begin() as connection:
    if "users" in inspect(connection).get_table_names():
        user_columns = {column["name"] for column in inspect(connection).get_columns("users")}
        if "token_version" not in user_columns:
            connection.execute(text("ALTER TABLE users ADD COLUMN token_version INTEGER NOT NULL DEFAULT 0"))


@asynccontextmanager
async def lifespan(app: FastAPI):
    async with httpx.AsyncClient(timeout=AI_REQUEST_TIMEOUT_SECONDS) as ai_client:
        app.state.ai_client = ai_client
        yield


app = FastAPI(title="Belupacito API", lifespan=lifespan)


class ChatTimingMiddleware:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["path"] != "/api/chat" or scope["method"] != "POST":
            await self.app(scope, receive, send)
            return
        request_started = time.perf_counter()
        scope.setdefault("state", {})["chat_received_at"] = request_started
        status_code = 500
        logger.info("[CHAT] Request received path=/api/chat")

        async def send_with_timing(message):
            nonlocal status_code
            if message["type"] == "http.response.start":
                status_code = message["status"]
            await send(message)
            if message["type"] == "http.response.body" and not message.get("more_body", False):
                logger.info("[CHAT] Response sent to browser status=%s backend_total=%.3fs", status_code, time.perf_counter() - request_started)

        try:
            await self.app(scope, receive, send_with_timing)
        except Exception as error:
            logger.error("[CHAT] Request failed before response error=%s backend_elapsed=%.3fs", type(error).__name__, time.perf_counter() - request_started)
            raise


app.add_middleware(ChatTimingMiddleware)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    return JSONResponse(status_code=422, content={"success": False, "message": "Please check the information you entered."})


@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException):
    if request.url.path.startswith("/api/"):
        message = exc.detail if isinstance(exc.detail, str) else "Please check the information you entered."
        return JSONResponse(status_code=exc.status_code, content={"success": False, "message": message})
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logging.getLogger(__name__).exception("Unhandled request error: %s", exc)
    if request.url.path.startswith("/api/"):
        return JSONResponse(status_code=500, content={"success": False, "message": "Something went wrong while processing your request."})
    return JSONResponse(status_code=500, content={"detail": "Something went wrong while loading Belupacito."})
app.include_router(auth_router)
app.include_router(chat_router)
app.include_router(conversation_router)

ROOT = Path(__file__).resolve().parent.parent
PUBLIC_ASSETS = frozenset(
    {
        "api-config.js",
        "auth.css",
        "auth.js",
        "background.jpg",
        "butterfly.css",
        "butterfly.js",
        "dust-motes.js",
        "script.js",
        "style.css",
    }
)


class FrontendStaticFiles(StaticFiles):
    async def get_response(self, path, scope):
        if path not in PUBLIC_ASSETS:
            raise HTTPException(status_code=404, detail="Not Found")
        return await super().get_response(path, scope)


app.mount("/static", FrontendStaticFiles(directory=ROOT), name="static")


@app.get("/api/health")
def health():
    return {"status": "ok", "service": "Belupacito", "ai_provider": "Gemini", "ai_configured": bool(AI_API_KEY), "ai_model": AI_MODEL}


@app.get("/login")
def login_page():
    return FileResponse(ROOT / "login.html")


@app.get("/register")
def register_page():
    return FileResponse(ROOT / "register.html")


@app.get("/welcome")
@app.get("/chat")
def application_page():
    return FileResponse(ROOT / "index.html")


@app.get("/")
def index_page():
    return RedirectResponse("/welcome")


app.mount("/", FrontendStaticFiles(directory=ROOT), name="frontend")
