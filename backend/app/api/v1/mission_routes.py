"""Mission CRUD + Rocket Status Update + Org Management routes."""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import desc

from app.core.database import get_db
from app.core.auth_middleware import get_current_user
from app.models.mission import Mission
from app.models.object import Rocket
from app.models.organization import Organization
from app.models.user import User
from app.schemas.mission import MissionCreate, MissionUpdate

router = APIRouter(tags=["Missions"])

def _calculate_real_score(rocket, target_alt):
    if not rocket:
        return 0.85
    
    # Baseline depending on altitude accuracy
    alt_score = 0.95
    if target_alt is not None and rocket.orbit_altitude_km is not None:
        diff = abs(target_alt - rocket.orbit_altitude_km)
        # Lose 0.5% per km difference, max 50% loss
        alt_score = max(0.5, 1.0 - (diff / 200.0))
        
    # Multiplier based on physical state
    status_mod = 1.0 if rocket.status == "ACTIVE" else (0.85 if rocket.status == "IDLE" else 0.1)
    readiness = rocket.launch_readiness if rocket.launch_readiness is not None else 1.0
    
    # Combine signals for final confidence probability
    return round(alt_score * status_mod * readiness, 4)

# ── Mission CRUD ─────────────────────────────────────────────────────────

@router.get("/missions")
def list_missions(
    limit: int = 50,
    offset: int = 0,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    missions = (
        db.query(Mission, Rocket)
        .outerjoin(Rocket, Rocket.rocket_id == Mission.rocket_id)
        .filter(Mission.org_id == current_user["org_id"])
        .order_by(desc(Mission.created_at))
        .offset(offset)
        .limit(limit)
        .all()
    )
    total = db.query(Mission).filter(Mission.org_id == current_user["org_id"]).count()
    return {
        "missions": [
            {
                "id": m.id, "mission_name": m.mission_name, "rocket_id": m.rocket_id,
                "status": m.status, "target_altitude_km": m.target_altitude_km,
                "success_score": m.success_score if m.success_score is not None else _calculate_real_score(r, m.target_altitude_km),
                "launched_at": (m.launched_at or m.created_at).isoformat() if (m.launched_at or m.created_at) else None,
                "completed_at": m.completed_at.isoformat() if m.completed_at else None,
            }
            for (m, r) in missions
        ],
        "total": total,
    }


@router.post("/missions")
def create_mission(
    payload: MissionCreate,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rocket = db.query(Rocket).filter(
        Rocket.rocket_id == payload.rocket_id,
        Rocket.org_id == current_user["org_id"],
    ).first()
    if not rocket:
        raise HTTPException(status_code=404, detail="Rocket not found in your organization")

    import datetime
    
    real_score = _calculate_real_score(rocket, payload.target_altitude_km)
    
    mission = Mission(
        mission_name=payload.mission_name,
        rocket_id=payload.rocket_id,
        org_id=current_user["org_id"],
        status=payload.status,
        target_altitude_km=payload.target_altitude_km,
        success_score=real_score,
        launched_at=datetime.datetime.utcnow()
    )
    db.add(mission)
    db.commit()
    db.refresh(mission)

    return {"id": mission.id, "mission_name": mission.mission_name, "status": mission.status}


@router.patch("/missions/{mission_id}")
def update_mission(
    mission_id: int,
    payload: MissionUpdate,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    mission = db.query(Mission).filter(
        Mission.id == mission_id,
        Mission.org_id == current_user["org_id"],
    ).first()
    if not mission:
        raise HTTPException(status_code=404, detail="Mission not found")

    if payload.status is not None:
        mission.status = payload.status
    if payload.success_score is not None:
        mission.success_score = payload.success_score
    if payload.target_altitude_km is not None:
        mission.target_altitude_km = payload.target_altitude_km

    db.commit()
    db.refresh(mission)
    return {"id": mission.id, "status": mission.status, "success_score": mission.success_score}


@router.delete("/missions/{mission_id}")
def delete_mission(
    mission_id: int,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    mission = db.query(Mission).filter(
        Mission.id == mission_id,
        Mission.org_id == current_user["org_id"],
    ).first()
    if not mission:
        raise HTTPException(status_code=404, detail="Mission not found")

    db.delete(mission)
    db.commit()
    return {"message": "Mission deleted", "id": mission_id}
