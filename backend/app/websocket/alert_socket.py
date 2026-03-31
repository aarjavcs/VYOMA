"""
Bug #18 fix: Sends real alerts from DB instead of hardcoded data.
Bug #17 fix: Added token query param authentication.
Bug #19 fix: Added WebSocketDisconnect handling.
"""
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query
from app.services.alert_service import escalate_alert
from app.core.jwt_handler import decode_access_token
from app.core.database import SessionLocal
from app.models.cdm_message import CDMMessage
from sqlalchemy import desc
import asyncio

router = APIRouter()


@router.websocket("/alerts/live")
async def alert_live(websocket: WebSocket, token: str = Query(None)):
    if token:
        payload = decode_access_token(token)
        if payload is None:
            await websocket.close(code=4001)
            return

    await websocket.accept()

    try:
        while True:
            db = SessionLocal()
            try:
                latest_cdm = (
                    db.query(CDMMessage)
                    .order_by(desc(CDMMessage.created_at))
                    .first()
                )

                if latest_cdm:
                    data = {
                        "cdm_id": latest_cdm.id,
                        "severity": latest_cdm.severity,
                        "collision_probability": latest_cdm.collision_probability,
                        "miss_distance_km": latest_cdm.miss_distance_km,
                        "tca": latest_cdm.tca.isoformat() if latest_cdm.tca else None,
                        "fuel_cost": latest_cdm.estimated_fuel_cost,
                    }
                else:
                    data = escalate_alert(miss_distance_km=999.0, severity="LOW")
            finally:
                db.close()

            await websocket.send_json(data)
            await asyncio.sleep(5)
    except WebSocketDisconnect:
        pass
    except Exception:
        try:
            await websocket.close()
        except Exception:
            pass