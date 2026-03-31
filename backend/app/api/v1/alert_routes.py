from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.auth_middleware import get_current_user
from app.services.alert_service import escalate_alert
from app.models.cdm_message import CDMMessage
from app.models.object import Rocket
from sqlalchemy import desc

router = APIRouter(tags=["Alerts"])


@router.get("/alerts")
def get_alerts(limit: int = 20, db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    rows = (
        db.query(CDMMessage, Rocket)
        .outerjoin(Rocket, Rocket.id == CDMMessage.object_a_id)
        .order_by(desc(CDMMessage.created_at))
        .limit(limit)
        .all()
    )
    return [
        {
            "cdm_id": r.id,
            "rocket_id": rkt.rocket_id if rkt else None,
            "rocket_name": rkt.name if rkt else None,
            "severity": r.severity,
            "collision_probability": r.collision_probability,
            "miss_distance_km": r.miss_distance_km,
            "tca": r.tca.isoformat() if r.tca else None,
            "fuel_cost": r.estimated_fuel_cost,
            "timestamp": r.created_at.isoformat() if r.created_at else None,
        }
        for (r, rkt) in rows
    ]


@router.post("/alerts/escalate")
def escalate(miss_distance_km: float, severity: str = None, current_user: dict = Depends(get_current_user)):
    return escalate_alert(miss_distance_km=miss_distance_km, severity=severity)
