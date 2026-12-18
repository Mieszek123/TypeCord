import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import and_, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import User, get_async_session
from app.models import Friendship
from app.realtime import connections
from app.users import current_active_user

router = APIRouter(tags=["friends"])


@router.post("/friends/{user_id}", status_code=201)
async def send_friend_request(
    user_id: uuid.UUID,
    user: User = Depends(current_active_user),
    session: AsyncSession = Depends(get_async_session),
):
    if user_id == user.id:
        raise HTTPException(status_code=400, detail="Cannot add yourself")

    if await session.get(User, user_id) is None:
        raise HTTPException(status_code=404, detail="User not found")

    existing = await session.scalar(
        select(Friendship).where(
            or_(
                and_(Friendship.requester_id == user.id, Friendship.addressee_id == user_id),
                and_(Friendship.requester_id == user_id, Friendship.addressee_id == user.id),
            )
        )
    )

    if existing is not None:
        # tamten już zaprosił mnie: zamiast nowego wiersza akceptuję jego zaproszenie
        if existing.requester_id == user_id and not existing.accepted:
            existing.accepted = True
            await session.commit()
            return {"status": "accepted"}
        raise HTTPException(status_code=409, detail="Already friends or request pending")

    session.add(Friendship(requester_id=user.id, addressee_id=user_id))
    await session.commit()
    return {"status": "pending"}


async def get_friend_ids(session: AsyncSession, user_id: uuid.UUID) -> list[uuid.UUID]:
    friendships = (await session.scalars(
        select(Friendship).where(
            or_(Friendship.requester_id == user_id, Friendship.addressee_id == user_id),
            Friendship.accepted,
        )
    )).all()

    # w każdym wierszu jestem albo requesterem, albo addressee: biorę tego drugiego
    return [
        f.addressee_id if f.requester_id == user_id else f.requester_id
        for f in friendships
    ]


@router.get("/friends")
async def list_friends(
    user: User = Depends(current_active_user),
    session: AsyncSession = Depends(get_async_session),
):
    friend_ids = await get_friend_ids(session, user.id)

    friends = (await session.scalars(
        select(User).where(User.id.in_(friend_ids))
    )).unique().all()

    return [{"id": u.id, "nickname": u.nickname, "online": u.id in connections} for u in friends]

@router.get("/friends/requests")
async def incoming_requests(
    user: User = Depends(current_active_user),
    session: AsyncSession = Depends(get_async_session),
):
    requester_ids = (await session.scalars(
        select(Friendship.requester_id).where(
            Friendship.addressee_id == user.id,
            Friendship.accepted == False,  # noqa: E712
        )
    )).all()

    requesters = (await session.scalars(
        select(User).where(User.id.in_(requester_ids))
    )).unique().all()

    return [{"id": u.id, "nickname": u.nickname} for u in requesters]

@router.get("/friends/lookup")
async def lookup_user(
    nickname: str,
    user: User = Depends(current_active_user),
    session: AsyncSession = Depends(get_async_session),
):
    found = await session.scalar(select(User).where(User.nickname == nickname))
    if found is None:
        raise HTTPException(status_code=404, detail="User not found")
    return {"id": found.id, "nickname": found.nickname}
