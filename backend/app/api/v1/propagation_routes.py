from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.auth_middleware import get_current_user
from app.models.tle_snapshot import TLESnapshot
from app.services.propagation_service import propagate_tle
from app.repositories.propagation_repo import save_states

router = APIRouter(tags=["Propagation"])


@router.post("/propagate/{tle_id}")
def propagate(tle_id: int, db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    tle = db.query(TLESnapshot).filter(TLESnapshot.id == tle_id).first()
    if not tle:
        return {"error": "TLE not found"}

    states = propagate_tle(tle.line1, tle.line2)
    save_states(db, tle_id, states)
    return {"message": "Propagation complete", "states_generated": len(states)}