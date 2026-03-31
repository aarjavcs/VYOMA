from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.auth_middleware import get_current_user
from app.models.collision_event import CollisionEvent
from app.models.collision_probability import CollisionProbability
from app.services.avoidance_service import get_avoidance_maneuver
from app.services.cdm_service import generate_cdm_packet
from app.repositories.cdm_repo import save_cdm

router = APIRouter(tags=["CDM Alerts"])


@router.post("/cdm/generate/{event_id}")
def generate_cdm(event_id: int, db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    event = db.query(CollisionEvent).filter(CollisionEvent.id == event_id).first()
    probability = (
        db.query(CollisionProbability)
        .filter(CollisionProbability.collision_event_id == event_id)
        .order_by(CollisionProbability.id.desc())
        .first()
    )

    if not event or not probability:
        return {"error": "Missing event or probability"}

    maneuver = get_avoidance_maneuver()
    packet = generate_cdm_packet(event, probability, maneuver)
    row = save_cdm(db, packet)

    return {
        "cdm_id": row.id,
        "collision_probability": row.collision_probability,
        "recommended_maneuver": {"delta_v_x": row.delta_v_x, "delta_v_y": row.delta_v_y, "delta_v_z": row.delta_v_z},
        "fuel_cost": row.estimated_fuel_cost,
        "severity": row.severity,
        "tca": row.tca,
    }