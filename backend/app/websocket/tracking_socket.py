"""
Bug #19 fix: Added WebSocketDisconnect handling.
Bug #17 fix: Added token query param authentication.
"""
import asyncio
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query
from app.services.live_tracker_service import latest_live_snapshot
from app.core.jwt_handler import decode_access_token

router = APIRouter()


@router.websocket("/live/tracking")
async def live_tracking_socket(websocket: WebSocket, token: str = Query(None)):
    if token:
        payload = decode_access_token(token)
        if payload is None:
            await websocket.close(code=4001)
            return

    await websocket.accept()

    try:
        while True:
            await websocket.send_json(latest_live_snapshot)
            await asyncio.sleep(2)
    except WebSocketDisconnect:
        pass
    except Exception:
        try:
            await websocket.close()
        except Exception:
            pass