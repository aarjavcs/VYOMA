from sqlalchemy.orm import Session
from sqlalchemy import desc
from fastapi import HTTPException, status

from app.models.object import Rocket
from app.models.telemetry import RocketTelemetry
from app.models.mission import Mission
from app.models.debris_risk_field import DebrisRiskField


def _get_shell_risk(db: Session, altitude_km: float) -> str:
    if altitude_km is None:
        return "UNKNOWN"

    field = (
        db.query(DebrisRiskField)
        .filter(
            DebrisRiskField.min_altitude_km <= altitude_km,
            DebrisRiskField.max_altitude_km > altitude_km,
        )
        .first()
    )
    return field.risk_level if field else "LOW"


def _get_mission_health(db: Session, rocket_id: str) -> str:
    mission = (
        db.query(Mission)
        .filter(Mission.rocket_id == rocket_id)
        .order_by(desc(Mission.created_at))
        .first()
    )
    if not mission:
        return "NO_MISSION"
    return mission.status


def _build_rocket_card(db: Session, rocket: Rocket) -> dict:
    latest_telemetry = (
        db.query(RocketTelemetry)
        .filter(RocketTelemetry.rocket_id == rocket.rocket_id)
        .order_by(desc(RocketTelemetry.created_at))
        .first()
    )

    altitude = rocket.orbit_altitude_km
    if latest_telemetry and latest_telemetry.altitude_km:
        altitude = latest_telemetry.altitude_km

    return {
        "rocket_id": rocket.rocket_id,
        "name": rocket.name,
        "status": rocket.status,
        "orbit_altitude_km": altitude,
        "target_altitude_km": rocket.target_altitude_km,
        "launch_readiness": rocket.launch_readiness,
        "fuel_remaining": latest_telemetry.fuel_remaining if latest_telemetry else None,
        "failure_probability": latest_telemetry.failure_probability if latest_telemetry else None,
        "debris_shell_risk": _get_shell_risk(db, altitude),
        "mission_health": _get_mission_health(db, rocket.rocket_id),
    }


def get_fleet(db: Session, org_id: int):
    rockets = db.query(Rocket).filter(Rocket.org_id == org_id).all()
    cards = [_build_rocket_card(db, r) for r in rockets]
    health = compute_fleet_health(db, org_id, rockets, cards)

    return {
        "rockets": cards,
        "fleet_health": health,
    }


def compute_fleet_health(db: Session, org_id: int, rockets=None, cards=None):
    if rockets is None:
        rockets = db.query(Rocket).filter(Rocket.org_id == org_id).all()
    if cards is None:
        cards = [_build_rocket_card(db, r) for r in rockets]

    total = len(rockets)
    active = sum(1 for r in rockets if r.status == "ACTIVE")
    failed = sum(1 for r in rockets if r.status == "FAILED")

    avg_readiness = round(sum(r.launch_readiness or 0 for r in rockets) / total, 2) if total > 0 else 0
    fuels = [c["fuel_remaining"] for c in cards if c["fuel_remaining"] is not None]
    avg_fuel = round(sum(fuels) / len(fuels), 2) if fuels else 100.0

    health_penalty = failed * 15
    readiness_score = avg_readiness * 40
    fuel_score = (avg_fuel / 100) * 30 if avg_fuel <= 100 else 30
    active_score = (active / total * 30) if total > 0 else 0

    health_score = round(min(100, max(0, readiness_score + fuel_score + active_score - health_penalty)), 1)

    return {
        "org_id": org_id,
        "health_score": health_score,
        "total_rockets": total,
        "active": active,
        "failed": failed,
        "avg_readiness": avg_readiness,
        "avg_fuel": avg_fuel,
    }


def get_rocket_card(db: Session, rocket_id: str, org_id: int):
    rocket = (
        db.query(Rocket)
        .filter(Rocket.rocket_id == rocket_id, Rocket.org_id == org_id)
        .first()
    )
    if not rocket:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Rocket not found")

    return _build_rocket_card(db, rocket)


def register_rocket(db: Session, org_id: int, data: dict):
    existing = db.query(Rocket).filter(Rocket.rocket_id == data["rocket_id"]).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Rocket ID already exists")

    rocket = Rocket(
        rocket_id=data["rocket_id"],
        name=data["name"],
        org_id=org_id,
        target_altitude_km=data.get("target_altitude_km"),
        orbit_altitude_km=data.get("orbit_altitude_km"),
        status="IDLE",
    )

    db.add(rocket)
    db.commit()
    db.refresh(rocket)

    return _build_rocket_card(db, rocket)
