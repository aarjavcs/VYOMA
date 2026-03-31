from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.auth_middleware import get_current_user
from app.schemas.rocket import WhatIfRequest
from app.services.rocket_detail_service import (
    get_rocket_live_telemetry,
    get_rocket_telemetry_history,
    get_rocket_collision_probability,
    get_rocket_stage_debris,
    get_rocket_maneuver_recommendation,
    run_whatif_simulation,
)

router = APIRouter(tags=["Rocket Detail / Digital Twin"])


@router.get("/rocket/{rocket_id}/live")
def rocket_live(
    rocket_id: str,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return get_rocket_live_telemetry(db, rocket_id, org_id=current_user["org_id"])


@router.get("/rocket/{rocket_id}/history")
def rocket_history(
    rocket_id: str,
    limit: int = 100,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return get_rocket_telemetry_history(db, rocket_id, limit, org_id=current_user["org_id"])


@router.get("/rocket/{rocket_id}/collision")
def rocket_collision(
    rocket_id: str,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return get_rocket_collision_probability(db, rocket_id, org_id=current_user["org_id"])


@router.get("/rocket/{rocket_id}/debris")
def rocket_debris(
    rocket_id: str,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return get_rocket_stage_debris(db, rocket_id, org_id=current_user["org_id"])


@router.get("/rocket/{rocket_id}/maneuver")
def rocket_maneuver(
    rocket_id: str,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return get_rocket_maneuver_recommendation(db, rocket_id, org_id=current_user["org_id"])


@router.post("/rocket/{rocket_id}/whatif")
def rocket_whatif(
    rocket_id: str,
    payload: WhatIfRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return run_whatif_simulation(db, rocket_id, payload.model_dump(), org_id=current_user["org_id"])
