from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.auth_middleware import get_current_user
from app.schemas.fleet import RocketRegister
from app.services.fleet_service import (
    get_fleet,
    compute_fleet_health,
    get_rocket_card,
    register_rocket,
)

router = APIRouter(tags=["Fleet"])


@router.get("/fleet")
def fleet_list(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return get_fleet(db, current_user["org_id"])


@router.get("/fleet/health")
def fleet_health(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return compute_fleet_health(db, current_user["org_id"])


@router.get("/fleet/{rocket_id}")
def fleet_rocket_card(
    rocket_id: str,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return get_rocket_card(db, rocket_id, current_user["org_id"])


@router.post("/fleet/register")
def fleet_register(
    payload: RocketRegister,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return register_rocket(db, current_user["org_id"], payload.model_dump())
