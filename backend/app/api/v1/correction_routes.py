from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.auth_middleware import get_current_user
from app.models.propagated_state import PropagatedState
from app.services.ml_correction_service import correct_trajectory
from app.repositories.correction_repo import save_corrected_state

router = APIRouter(tags=["ML Correction"])


@router.post("/trajectory/correct/{tle_id}")
def correct_states(tle_id: int, db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    states = db.query(PropagatedState).filter(PropagatedState.tle_id == tle_id).order_by(PropagatedState.timestamp).all()
    if not states:
        return {"error": "No propagated states found"}

    saved = 0
    for state in states:
        corrected = correct_trajectory(state)
        save_corrected_state(db, tle_id, state, corrected)
        saved += 1

    return {"message": "ML correction complete", "states_corrected": saved}