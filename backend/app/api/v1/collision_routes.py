from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.auth_middleware import get_current_user
from app.models.propagated_state import PropagatedState
from app.services.collision_service import detect_collision
from app.repositories.collision_repo import save_collision

router = APIRouter(tags=["Collision"])


@router.post("/collision/check")
def collision_check(tle_a: int, tle_b: int, db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    states_a = db.query(PropagatedState).filter(PropagatedState.tle_id == tle_a).order_by(PropagatedState.timestamp).all()
    states_b = db.query(PropagatedState).filter(PropagatedState.tle_id == tle_b).order_by(PropagatedState.timestamp).all()

    if not states_a or not states_b:
        return {"error": "Missing propagated states"}

    result = detect_collision(states_a, states_b)
    event = save_collision(db, tle_a, tle_b, result)

    return {"event_id": event.id, "closest_distance_km": result["closest_distance_km"], "tca": result["tca"], "severity": result["severity"]}