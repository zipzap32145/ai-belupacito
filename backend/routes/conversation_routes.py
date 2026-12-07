from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..auth import get_current_user
from ..database import get_db
from ..models import Conversation, Message, User
from ..schemas import ConversationResponse, ConversationSummary

router = APIRouter(prefix="/api/conversations", tags=["conversations"])


@router.post("", response_model=ConversationSummary)
def create_conversation(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    conversation = Conversation(user_id=user.id)
    db.add(conversation)
    db.commit()
    db.refresh(conversation)
    return conversation


@router.get("", response_model=list[ConversationSummary])
def list_conversations(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return db.scalars(select(Conversation).where(Conversation.user_id == user.id).order_by(Conversation.updated_at.desc()).limit(30)).all()


@router.get("/{conversation_id}", response_model=ConversationResponse)
def get_conversation(conversation_id: int, before: int | None = Query(default=None, gt=0), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    conversation = db.scalar(select(Conversation).where(Conversation.id == conversation_id, Conversation.user_id == user.id))
    if not conversation:
        raise HTTPException(status_code=404, detail="Conversation not found.")
    messages_query = select(Message).where(Message.conversation_id == conversation_id)
    if before is not None:
        messages_query = messages_query.where(Message.id < before)
    page = db.scalars(messages_query.order_by(Message.id.desc()).limit(51)).all()
    has_more_messages = len(page) > 50
    messages = list(reversed(page[:50]))
    return {
        "id": conversation.id,
        "title": conversation.title,
        "created_at": conversation.created_at,
        "updated_at": conversation.updated_at,
        "messages": messages,
        "has_more_messages": has_more_messages,
        "next_before_message_id": messages[0].id if has_more_messages and messages else None,
    }


@router.delete("/{conversation_id}")
def delete_conversation(conversation_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    conversation = db.scalar(select(Conversation).where(Conversation.id == conversation_id, Conversation.user_id == user.id))
    if not conversation:
        raise HTTPException(status_code=404, detail="Conversation not found.")
    db.delete(conversation)
    db.commit()
    return {"success": True, "message": "Conversation deleted successfully."}
