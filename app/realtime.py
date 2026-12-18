import uuid
from collections import defaultdict

from fastapi import WebSocket

# shortcut: connections live in this process's memory, so this works with one uvicorn worker only; with more workers use Redis pub/sub
connections: dict[uuid.UUID, set[WebSocket]] = defaultdict(set)


async def broadcast(user_ids: list[uuid.UUID], payload: dict) -> None:
    for user_id in user_ids:
        for websocket in list(connections.get(user_id, ())):
            try:
                await websocket.send_json(payload)
            except Exception:
                # the socket died before its disconnect was handled: drop it
                connections[user_id].discard(websocket)
