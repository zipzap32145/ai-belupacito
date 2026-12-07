import logging
import time
from collections import defaultdict, deque
from threading import Lock

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import JSONResponse
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..auth import create_access_token, get_current_user, hash_password, verify_password
from ..database import get_db
from ..models import User
from ..schemas import LoginRequest, RegisterRequest, TokenResponse, UserResponse

router = APIRouter(prefix="/api/auth", tags=["auth"])
logger = logging.getLogger(__name__)
_LOGIN_FAILURES: dict[str, deque[float]] = defaultdict(deque)
_LOGIN_FAILURES_LOCK = Lock()
_LOGIN_WINDOW_SECONDS = 15 * 60
_LOGIN_FAILURE_LIMIT = 10


def _login_attempts_exceeded(client_host: str) -> bool:
    now = time.monotonic()
    with _LOGIN_FAILURES_LOCK:
        if client_host not in _LOGIN_FAILURES and len(_LOGIN_FAILURES) >= 2048:
            _LOGIN_FAILURES.pop(next(iter(_LOGIN_FAILURES)))
        failures = _LOGIN_FAILURES[client_host]
        while failures and now - failures[0] >= _LOGIN_WINDOW_SECONDS:
            failures.popleft()
        if not failures:
            _LOGIN_FAILURES.pop(client_host, None)
            return False
        return len(failures) >= _LOGIN_FAILURE_LIMIT


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    email = str(payload.email).lower()
    if db.scalar(select(User).where(User.email == email)):
        return JSONResponse(status_code=409, content={"success": False, "message": "An account with this email already exists."})
    if db.scalar(select(User).where(User.username == payload.username)):
        return JSONResponse(status_code=409, content={"success": False, "message": "That username is already in use."})
    user = User(username=payload.username, email=email, password_hash=hash_password(payload.password))
    try:
        db.add(user)
        db.commit()
        db.refresh(user)
        user_response = UserResponse.model_validate(user)
        return TokenResponse(message="Account created successfully.", access_token=create_access_token(user.id, user.token_version), user=user_response)
    except IntegrityError as error:
        db.rollback()
        logger.exception("Registration failed due to a database constraint")
        return JSONResponse(status_code=409, content={"success": False, "message": "That email or username is already in use."})
    except Exception as error:
        db.rollback()
        logger.exception("Registration failed")
        raise HTTPException(status_code=500, detail="Something went wrong while creating your account.") from error


@router.post("/login")
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)):
    client_host = request.client.host if request.client else "unknown"
    rate_limit_key = f"{client_host}:{str(payload.email).lower()}"
    if _login_attempts_exceeded(rate_limit_key):
        return JSONResponse(status_code=429, content={"success": False, "message": "Too many unsuccessful attempts. Please wait 15 minutes and try again."})
    user = db.scalar(select(User).where(User.email == str(payload.email).lower()))
    if not user or not verify_password(payload.password, user.password_hash):
        with _LOGIN_FAILURES_LOCK:
            _LOGIN_FAILURES[rate_limit_key].append(time.monotonic())
        return JSONResponse(status_code=401, content={"success": False, "message": "Invalid email or password."})
    with _LOGIN_FAILURES_LOCK:
        _LOGIN_FAILURES.pop(rate_limit_key, None)
    user_response = UserResponse.model_validate(user)
    return TokenResponse(message="Login successful.", access_token=create_access_token(user.id, user.token_version), user=user_response)


@router.get("/me", response_model=UserResponse)
def me(user: User = Depends(get_current_user)):
    return user


@router.post("/logout")
def logout(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    user.token_version += 1
    db.commit()
    return {"success": True}
