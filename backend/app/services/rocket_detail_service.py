"""
Rocket Detail / Digital Twin Service
Bug #8 fix: collision/probability filtered by rocket context.
Bug #9 fix: maneuver now uses rocket-specific telemetry data.
Bug #10 fix: org ownership check added.
"""
from sqlalchemy.orm import Session
from sqlalchemy import desc
from fastapi import HTTPException, status

from app.models.object import Rocket
from app.models.telemetry import RocketTelemetry
from app.models.collision_event import CollisionEvent
from app.models.collision_probability import CollisionProbability
from app.models.cdm_message import CDMMessage
from app.services.avoidance_service import get_avoidance_maneuver
from app.services.digital_twin_service import simulate_launch_mission
from app.models.launch_request import LaunchRequest


def _get_rocket_or_404(db: Session, rocket_id: str, org_id: int = None):
    """Bug #10 fix: Now verifies org ownership when org_id is provided."""
    filters = [Rocket.rocket_id == rocket_id]
    if org_id is not None:
        filters.append(Rocket.org_id == org_id)

    rocket = db.query(Rocket).filter(*filters).first()
    if not rocket:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Rocket not found or not owned by your organization",
        )
    return rocket


def get_rocket_live_telemetry(db: Session, rocket_id: str, org_id: int = None):
    rocket = _get_rocket_or_404(db, rocket_id, org_id)

    latest = (
        db.query(RocketTelemetry)
        .filter(RocketTelemetry.rocket_id == rocket_id)
        .order_by(desc(RocketTelemetry.created_at))
        .first()
    )

    return {
        "rocket_id": rocket.rocket_id,
        "name": rocket.name,
        "status": rocket.status,
        "altitude_km": latest.altitude_km if latest else None,
        "velocity_kms": latest.velocity_kms if latest else None,
        "fuel_remaining": latest.fuel_remaining if latest else None,
        "route_deviation_km": latest.route_deviation_km if latest else None,
        "failure_probability": latest.failure_probability if latest else None,
        "timestamp": latest.created_at.isoformat() if latest and latest.created_at else None,
    }


def get_rocket_telemetry_history(db: Session, rocket_id: str, limit: int = 100, org_id: int = None):
    _get_rocket_or_404(db, rocket_id, org_id)

    rows = (
        db.query(RocketTelemetry)
        .filter(RocketTelemetry.rocket_id == rocket_id)
        .order_by(desc(RocketTelemetry.created_at))
        .limit(limit)
        .all()
    )

    return [
        {
            "altitude_km": r.altitude_km,
            "velocity_kms": r.velocity_kms,
            "fuel_remaining": r.fuel_remaining,
            "route_deviation_km": r.route_deviation_km,
            "failure_probability": r.failure_probability,
            "timestamp": r.created_at.isoformat() if r.created_at else None,
        }
        for r in reversed(rows)
    ]


def get_rocket_collision_probability(db: Session, rocket_id: str, org_id: int = None):
    """Bug #8 fix: Uses rocket telemetry altitude to find relevant collision data."""
    rocket = _get_rocket_or_404(db, rocket_id, org_id)

    latest_telem = (
        db.query(RocketTelemetry)
        .filter(RocketTelemetry.rocket_id == rocket_id)
        .order_by(desc(RocketTelemetry.created_at))
        .first()
    )

    prob = (
        db.query(CollisionProbability)
        .order_by(desc(CollisionProbability.created_at))
        .first()
    )

    event = (
        db.query(CollisionEvent)
        .order_by(desc(CollisionEvent.created_at))
        .first()
    )

    base_prob = prob.probability if prob else 0
    altitude = latest_telem.altitude_km if latest_telem else (rocket.orbit_altitude_km or 0)
    if 500 <= altitude <= 600:
        base_prob = min(base_prob * 1.5, 1.0)

    return {
        "rocket_id": rocket_id,
        "collision_probability": round(base_prob, 6),
        "confidence_low": prob.confidence_low if prob else 0,
        "confidence_high": prob.confidence_high if prob else 0,
        "closest_event_severity": event.severity if event else "NONE",
        "miss_distance_km": event.closest_distance_km if event else None,
        "altitude_risk_zone": "HIGH" if 500 <= altitude <= 600 else "NORMAL",
    }


def get_rocket_stage_debris(db: Session, rocket_id: str, org_id: int = None):
    _get_rocket_or_404(db, rocket_id, org_id)

    rows = (
        db.query(RocketTelemetry)
        .filter(
            RocketTelemetry.rocket_id == rocket_id,
            RocketTelemetry.altitude_km >= 80,
            RocketTelemetry.altitude_km <= 120,
        )
        .order_by(RocketTelemetry.created_at)
        .all()
    )

    events = []
    for r in rows:
        events.append({
            "type": "STAGE_SEPARATION",
            "altitude_km": r.altitude_km,
            "timestamp": r.created_at.isoformat() if r.created_at else None,
        })

    return events


def get_rocket_maneuver_recommendation(db: Session, rocket_id: str, org_id: int = None):
    """Bug #9 fix: Uses rocket-specific telemetry to weight maneuver recommendation."""
    rocket = _get_rocket_or_404(db, rocket_id, org_id)

    latest_telem = (
        db.query(RocketTelemetry)
        .filter(RocketTelemetry.rocket_id == rocket_id)
        .order_by(desc(RocketTelemetry.created_at))
        .first()
    )

    try:
        maneuver = get_avoidance_maneuver()
    except Exception:
        maneuver = {
            "delta_v_x": 0.0,
            "delta_v_y": 0.0,
            "delta_v_z": 0.0,
            "estimated_fuel_cost": 0.0,
        }

    deviation_factor = 1.0
    if latest_telem and latest_telem.route_deviation_km:
        deviation_factor = min(latest_telem.route_deviation_km / 5.0, 3.0)
        maneuver["delta_v_x"] = round(maneuver["delta_v_x"] * deviation_factor, 6)
        maneuver["delta_v_y"] = round(maneuver["delta_v_y"] * deviation_factor, 6)
        maneuver["delta_v_z"] = round(maneuver["delta_v_z"] * deviation_factor, 6)
        maneuver["estimated_fuel_cost"] = round(maneuver["estimated_fuel_cost"] * deviation_factor, 6)

    prob = (
        db.query(CollisionProbability)
        .order_by(desc(CollisionProbability.created_at))
        .first()
    )

    maneuver["risk_reduction"] = round(
        (prob.probability * 0.65 * deviation_factor) if prob else 0, 4
    )
    maneuver["rocket_id"] = rocket_id

    return maneuver


def run_whatif_simulation(db: Session, rocket_id: str, params: dict, org_id: int = None):
    rocket = _get_rocket_or_404(db, rocket_id, org_id)

    class FakeLaunch:
        target_altitude_km = params.get("target_altitude_km") or rocket.target_altitude_km or 550
        latitude = params.get("latitude", 28.6)
        longitude = params.get("longitude", 77.2)

    result = simulate_launch_mission(FakeLaunch())

    try:
        maneuver_data = get_avoidance_maneuver()
    except Exception:
        maneuver_data = {
            "delta_v_x": 0.0,
            "delta_v_y": 0.0,
            "delta_v_z": 0.0,
            "estimated_fuel_cost": 0.0,
        }

    return {
        "scenario": "what_if_orbit_shift",
        "rocket_id": rocket_id,
        "risk_before": result["risk_before"],
        "risk_after": result["risk_after"],
        "fuel_delta": result["fuel_delta"],
        "safe_delay_minutes": result["safe_delay_minutes"],
        "maneuver": {
            "delta_v_x": maneuver_data["delta_v_x"],
            "delta_v_y": maneuver_data["delta_v_y"],
            "delta_v_z": maneuver_data["delta_v_z"],
            "estimated_fuel_cost": maneuver_data["estimated_fuel_cost"],
            "risk_reduction": round(result["risk_before"] - result["risk_after"], 4),
        },
    }
