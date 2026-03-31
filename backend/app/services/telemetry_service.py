from app.core.database import SessionLocal
from app.models.telemetry import RocketTelemetry
import random


def save_telemetry(
    user_id: int,
    rocket_id: str,
    altitude_km: float,
    velocity_kms: float,
    fuel_remaining: float,
    route_deviation_km: float,
    org_id: int = None,
    mission_id: int = None,
):
    failure_probability = min(
        0.95,
        (route_deviation_km * 0.08) + ((100 - fuel_remaining) * 0.003)
    )

    db = SessionLocal()

    try:
        row = RocketTelemetry(
            user_id=user_id,
            rocket_id=rocket_id,
            org_id=org_id,
            mission_id=mission_id,
            altitude_km=altitude_km,
            velocity_kms=velocity_kms,
            fuel_remaining=fuel_remaining,
            route_deviation_km=route_deviation_km,
            failure_probability=round(failure_probability, 3),
        )

        db.add(row)
        db.commit()
        db.refresh(row)

        register_rocket(rocket_id)

        return {
            "telemetry_id": row.id,
            "rocket_id": rocket_id,
            "failure_probability": row.failure_probability,
            "fleet_status": "CRITICAL" if row.failure_probability > 0.7 else "STABLE",
        }
    finally:
        db.close()


def evolve_telemetry(rocket_id: str):
    db = SessionLocal()

    try:
        latest = (
            db.query(RocketTelemetry)
            .filter(RocketTelemetry.rocket_id == rocket_id)
            .order_by(RocketTelemetry.created_at.desc())
            .first()
        )

        if not latest:
            return {"error": "Rocket not found"}

        fuel_burn = random.uniform(1, 3)

        if latest.fuel_remaining <= 0:
            _pending_removals.add(rocket_id)
            return {
                "rocket_id": rocket_id,
                "mission_status": "FAILED_FUEL_EXHAUSTED",
                "final_altitude_km": latest.altitude_km,
                "stage_debris": None,
            }

        altitude_gain = random.uniform(1, 4)
        altitude = latest.altitude_km + altitude_gain
        velocity = latest.velocity_kms + random.uniform(0.05, 0.2)
        fuel = max(0, latest.fuel_remaining - fuel_burn)
        deviation = max(0, latest.route_deviation_km + random.uniform(-0.5, 0.8))

        stage_debris = None
        if 80 <= altitude <= 120:
            stage_debris = {
                "type": "STAGE_SEPARATION",
                "altitude_km": altitude,
            }

        result = save_telemetry(
            user_id=latest.user_id or 0,
            rocket_id=rocket_id,
            altitude_km=altitude,
            velocity_kms=velocity,
            fuel_remaining=fuel,
            route_deviation_km=deviation,
            org_id=latest.org_id,
            mission_id=latest.mission_id,
        )
        result["stage_debris"] = stage_debris
        return result
    finally:
        db.close()


tracked_rockets = set()
_pending_removals = set()


def register_rocket(rocket_id: str):
    tracked_rockets.add(rocket_id)


def evolve_all_rockets():
    global _pending_removals
    _pending_removals = set()

    for rocket_id in list(tracked_rockets):
        evolve_telemetry(rocket_id)

    tracked_rockets.difference_update(_pending_removals)
    _pending_removals = set()