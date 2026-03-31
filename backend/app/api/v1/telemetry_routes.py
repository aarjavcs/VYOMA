from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.auth_middleware import get_current_user
from app.services.telemetry_service import save_telemetry, evolve_telemetry

router = APIRouter(tags=["Rocket Telemetry"])


@router.post("/telemetry/ingest")
def ingest_telemetry(
    rocket_id: str,
    altitude_km: float,
    velocity_kms: float,
    fuel_remaining: float,
    route_deviation_km: float,
    current_user: dict = Depends(get_current_user),
):
    return save_telemetry(
        user_id=current_user["user_id"],
        rocket_id=rocket_id,
        altitude_km=altitude_km,
        velocity_kms=velocity_kms,
        fuel_remaining=fuel_remaining,
        route_deviation_km=route_deviation_km,
        org_id=current_user["org_id"],
    )


@router.post("/telemetry/evolve/{rocket_id}")
def evolve_rocket(rocket_id: str, current_user: dict = Depends(get_current_user)):
    return evolve_telemetry(rocket_id)