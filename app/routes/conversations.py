import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import User, get_async_session
from app.models import Conversation, ConversationMember, Message
from app.users import current_active_user

router = APIRouter(tags=["conversations"])


@router.post("/conversation")
async def create_conversation(
    other_id: uuid.UUID,
    user: User = Depends(current_active_user),
    session: AsyncSession = Depends(get_async_session)
):
    if other_id == user.id:
        raise HTTPException(status_code=400, detail="Cannot start a conversation with yourself")
    
    if await session.get(User, other_id) is None:
        raise HTTPException(status_code=404, detail="User not found")
    
    existing_id = await session.scalar(
    select(ConversationMember.conversation_id)
    .where(ConversationMember.user_id.in_([user.id, other_id]))
    .group_by(ConversationMember.conversation_id)
    .having(func.count() == 2)
    )

    if existing_id is not None:
        raise HTTPException(status_code=409, detail="Conversation already exists")

    conversation = Conversation()
    session.add(conversation)
    await session.flush()

    session.add_all([
        ConversationMember(conversation_id=conversation.id, user_id=user.id),
        ConversationMember(conversation_id=conversation.id, user_id=other_id)
    ])
    await session.commit()

    return {"conversation_id": conversation.id}

@router.get("/conversations")
async def list_conversations(
    user: User = Depends(current_active_user),
    session: AsyncSession = Depends(get_async_session),
):
    my_members = (await session.scalars(
        select(ConversationMember).where(ConversationMember.user_id == user.id)
    )).all()
    last_read = {m.conversation_id: m.last_read_message_id for m in my_members}

    rows = (await session.execute(
        select(ConversationMember.conversation_id, User.id, User.nickname)
        .join(User, User.id == ConversationMember.user_id)
        .where(
            ConversationMember.conversation_id.in_(last_read.keys()),
            ConversationMember.user_id != user.id,
        )
    )).all()

    result = []
    for conv_id, other_id, nickname in rows:
        last = await session.scalar(
            select(Message)
            .where(Message.conversation_id == conv_id)
            .order_by(Message.id.desc())
            .limit(1)
        )
        unread = await session.scalar(
            select(func.count()).select_from(Message).where(
                Message.conversation_id == conv_id,
                Message.id > (last_read[conv_id] or 0),
                Message.sender_id != user.id,
            )
        )
        result.append({
            "id": conv_id,
            "user": {"id": other_id, "nickname": nickname},
            "last_message": last and {
                "content": last.content,
                "sender_id": last.sender_id,
                "created_at": last.created_at,
            },
            "unread": unread,
        })

    # newest activity first, empty conversations at the end
    result.sort(key=lambda c: c["last_message"]["created_at"] if c["last_message"] else datetime.min.replace(tzinfo=timezone.utc), reverse=True)
    return result