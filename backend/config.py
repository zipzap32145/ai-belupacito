import os
import logging
from pathlib import Path

from dotenv import load_dotenv
load_dotenv()

ROOT_DIR = Path(__file__).resolve().parent.parent
load_dotenv(ROOT_DIR / ".env")
DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{(ROOT_DIR / 'belupacito.db').as_posix()}")
AI_API_KEY = os.getenv("AI_API_KEY", "").strip()
AI_API_URL = os.getenv("AI_API_URL", "https://generativelanguage.googleapis.com/v1beta/openai/").strip()
AI_MODEL = os.getenv("AI_MODEL", "gemini-3.6-flash").strip()
SECRET_KEY = os.getenv("SECRET_KEY", "").strip()

if not SECRET_KEY:
    raise RuntimeError("SECRET_KEY must be configured in environment variables.")

ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "120"))
MAX_MESSAGE_LENGTH = 2000
AI_REQUEST_TIMEOUT_SECONDS = float(os.getenv("AI_REQUEST_TIMEOUT_SECONDS", "30"))
AI_TOTAL_TIMEOUT_SECONDS = max(15.0, min(float(os.getenv("AI_TOTAL_TIMEOUT_SECONDS", "75")), 85.0))
AI_MAX_ATTEMPTS = max(1, min(int(os.getenv("AI_MAX_ATTEMPTS", "3")), 3))
AI_CONTEXT_MESSAGES = max(8, min(int(os.getenv("AI_CONTEXT_MESSAGES", "20")), 30))
AI_SUMMARY_THRESHOLD = max(AI_CONTEXT_MESSAGES + 4, int(os.getenv("AI_SUMMARY_THRESHOLD", "24")))
