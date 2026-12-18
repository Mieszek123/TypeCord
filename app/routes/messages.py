from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect, status
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import User, get_async_session
from app.models import ConversationMember, Message
from app.realtime import broadcast, connections
from app.routes.friends import get_friend_ids
from app.schemas import MessageCreate, MessageRead
from app.users import UserManager, current_active_user, get_jwt_strategy, get_user_manager

router = APIRouter(tags=["messages"])


async def ensure_member(session: AsyncSession, conversation_id: int, user: User) -> None:
    # 404, not 403: outsiders do not learn whether the conversation exists
    if await session.get(ConversationMember, (conversation_id, user.id)) is None:
        raise HTTPException(status_code=404, detail="Conversation not found")


@router.post("/conversations/{conversation_id}/messages", status_code=201, response_model=MessageRead)
async def send_message(
    conversation_id: int,
    data: MessageCreate,
    user: User = Depends(current_active_user),
    session: AsyncSession = Depends(get_async_session),
):
    await ensure_member(session, conversation_id, user)

    # sender and time come from the server, never from the client
    message = Message(conversation_id=conversation_id, sender_id=user.id, content=data.content)
    session.add(message)
    await session.commit()
    await session.refresh(message)

    member_ids = (await session.scalars(
        select(ConversationMember.user_id).where(ConversationMember.conversation_id == conversation_id)
    )).all()
    payload = MessageRead.model_validate(message).model_dump(mode="json")
    await broadcast(member_ids, {"type": "message", **payload})

    return message


@router.get("/conversations/{conversation_id}/messages", response_model=list[MessageRead])
async def list_messages(
    conversation_id: int,
    user: User = Depends(current_active_user),
    session: AsyncSession = Depends(get_async_session),
):
    await ensure_member(session, conversation_id, user)

    # shortcut: returns the whole history; add pagination (e.g. ?before_id=) once conversations get long
    return (await session.scalars(
        select(Message).where(Message.conversation_id == conversation_id).order_by(Message.id)
    )).all()

@router.post("/conversations/{conversation_id}/read", status_code=204)
async def mark_read(
    conversation_id: int,
    user: User = Depends(current_active_user),
    session: AsyncSession = Depends(get_async_session),
):
    member = await session.get(ConversationMember, (conversation_id, user.id))
    if member is None:
        raise HTTPException(status_code=404, detail="Conversation not found")

    member.last_read_message_id = await session.scalar(
        select(func.max(Message.id)).where(Message.conversation_id == conversation_id)
    )
    await session.commit()


@router.websocket("/ws")
async def websocket_endpoint(
    websocket: WebSocket,
    token: str,
    session: AsyncSession = Depends(get_async_session),
    user_manager: UserManager = Depends(get_user_manager),
):
    # browsers cannot set headers on a WebSocket, so the JWT comes as ?token=
    user = await get_jwt_strategy().read_token(token, user_manager)
    if user is None or not user.is_active:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return
    # shortcut: friends added while the socket is open get no presence events until reconnect
    friend_ids = await get_friend_ids(session, user.id)
    # give the DB connection back: the socket may stay open for hours
    await session.close()

    await websocket.accept()
    # first socket = just came online; another tab of the same user changes nothing
    if not connections[user.id]:
        await broadcast(friend_ids, {"type": "presence", "user_id": str(user.id), "online": True})
    connections[user.id].add(websocket)
    try:
        while True:
            # clients send messages over HTTP; this loop only waits for the disconnect
            await websocket.receive_text()
    except WebSocketDisconnect:
        pass
    finally:
        connections[user.id].discard(websocket)
        if not connections[user.id]:
            del connections[user.id]
            await broadcast(friend_ids, {"type": "presence", "user_id": str(user.id), "online": False})
