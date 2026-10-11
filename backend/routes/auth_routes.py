import logging

from fastapi import APIRouter, Depends, HTTPException, status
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
        return TokenResponse(message="Account created successfully.", access_token=create_access_token(user.id), user=user)
    except IntegrityError as error:
        db.rollback()
        logger.exception("Registration failed due to a database constraint")
        return JSONResponse(status_code=409, content={"success": False, "message": "That email or username is already in use."})
    except Exception as error:
        db.rollback()
        logger.exception("Registration failed")
        raise HTTPException(status_code=500, detail="Something went wrong while creating your account.") from error


@router.post("/login")
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == str(payload.email).lower()))
    if not user or not verify_password(payload.password, user.password_hash):
        return {"success": False, "message": "Invalid email or password."}
    return TokenResponse(message="Login successful.", access_token=create_access_token(user.id), user=user)


@router.get("/me", response_model=UserResponse)
def me(user: User = Depends(get_current_user)):
    return user


@router.post("/logout")
def logout(user: User = Depends(get_current_user)):
    return {"success": True}