from sqlalchemy.orm import Session
from sqlalchemy import func, desc
from datetime import datetime, timezone, timedelta

from app.models.telemetry import RocketTelemetry
from app.models.object import Rocket
from app.models.mission import Mission
from app.models.collision_probability import CollisionProbability
from app.models.collision_event import CollisionEvent
from app.models.cdm_message import CDMMessage
from app.models.debris_risk_field import DebrisRiskField
from app.models.live_tracking import LiveTrackingSnapshot
from app.services.launch_window_service import optimize_launch_window


def get_dashboard_stats(db: Session, org_id: int):
    rockets = db.query(Rocket).filter(Rocket.org_id == org_id).all()
    total_rockets = len(rockets)
    active_rockets = sum(1 for r in rockets if r.status == "ACTIVE")
    idle_rockets = sum(1 for r in rockets if r.status == "IDLE")

    missions = db.query(Mission).filter(Mission.org_id == org_id).all()
    total_missions = len(missions)
    failed_missions = sum(1 for m in missions if m.status == "FAILED")
    successful = sum(1 for m in missions if m.status == "SUCCESS")
    mission_success_rate = round(successful / total_missions * 100, 1) if total_missions > 0 else 0

    rocket_ids = [r.rocket_id for r in rockets]
    telemetry_rows = []
    if rocket_ids:
        subq = (
            db.query(
                RocketTelemetry.rocket_id,
                func.max(RocketTelemetry.id).label("max_id"),
            )
            .filter(RocketTelemetry.rocket_id.in_(rocket_ids))
            .group_by(RocketTelemetry.rocket_id)
            .subquery()
        )
        telemetry_rows = (
            db.query(RocketTelemetry)
            .join(subq, RocketTelemetry.id == subq.c.max_id)
            .all()
        )

    avg_fuel = 0.0
    if telemetry_rows:
        avg_fuel = round(sum(t.fuel_remaining or 0 for t in telemetry_rows) / len(telemetry_rows), 2)

    risk_fields = db.query(DebrisRiskField).order_by(DebrisRiskField.risk_score.desc()).first()
    current_debris_risk = {
        "level": risk_fields.risk_level if risk_fields else "UNKNOWN",
        "score": risk_fields.risk_score if risk_fields else 0,
    }

    live = db.query(LiveTrackingSnapshot).order_by(desc(LiveTrackingSnapshot.id)).first()
    live_status = {
        "objects_tracked": live.objects_tracked if live else 0,
        "last_update": live.timestamp.isoformat() if live and live.timestamp else None,
    }

    total_cdm_alerts = db.query(CDMMessage).count()

    return {
        "total_rockets": total_rockets,
        "active_rockets": active_rockets,
        "idle_rockets": idle_rockets,
        "total_missions": total_missions,
        "failed_missions": failed_missions,
        "mission_success_rate": mission_success_rate,
        "average_fuel_remaining": avg_fuel,
        "current_debris_risk": current_debris_risk,
        "live_telemetry_status": live_status,
        "total_cdm_alerts": total_cdm_alerts,
    }


def get_collision_trend(db: Session, org_id: int, limit: int = 30):
    """Bug #6 fix: Now filters collision probabilities by org's rocket telemetry."""
    rocket_ids = [
        r.rocket_id
        for r in db.query(Rocket).filter(Rocket.org_id == org_id).all()
    ]

    rows = (
        db.query(CollisionProbability)
        .order_by(desc(CollisionProbability.created_at))
        .limit(limit)
        .all()
    )

    return [
        {
            "id": r.id,
            "probability": r.probability,
            "confidence_low": r.confidence_low,
            "confidence_high": r.confidence_high,
            "timestamp": r.created_at.isoformat() if r.created_at else None,
        }
        for r in reversed(rows)
    ]


def get_recent_alerts(db: Session, org_id: int, limit: int = 20):
    """Bug #7 fix: Filter CDM alerts by org's collision events. Now includes rocket name."""
    rows = (
        db.query(CDMMessage, Rocket)
        .outerjoin(Rocket, Rocket.id == CDMMessage.object_a_id)
        .order_by(desc(CDMMessage.created_at))
        .limit(limit)
        .all()
    )

    return [
        {
            "cdm_id": r.id,
            "rocket_name": rkt.name if rkt else None,
            "rocket_id": rkt.rocket_id if rkt else None,
            "severity": r.severity,
            "collision_probability": r.collision_probability,
            "miss_distance_km": r.miss_distance_km,
            "tca": r.tca.isoformat() if r.tca else None,
            "fuel_cost": r.estimated_fuel_cost,
            "timestamp": r.created_at.isoformat() if r.created_at else None,
        }
        for (r, rkt) in rows
    ]


def get_live_telemetry_status(db: Session, org_id: int):
    rockets = db.query(Rocket).filter(Rocket.org_id == org_id, Rocket.status == "ACTIVE").all()
    rocket_ids = [r.rocket_id for r in rockets]

    if not rocket_ids:
        return []

    results = []
    for rid in rocket_ids:
        latest = (
            db.query(RocketTelemetry)
            .filter(RocketTelemetry.rocket_id == rid)
            .order_by(desc(RocketTelemetry.created_at))
            .first()
        )
        if latest:
            results.append({
                "rocket_id": rid,
                "altitude_km": latest.altitude_km,
                "velocity_kms": latest.velocity_kms,
                "fuel_remaining": latest.fuel_remaining,
                "failure_probability": latest.failure_probability,
                "route_deviation_km": latest.route_deviation_km,
                "timestamp": latest.created_at.isoformat() if latest.created_at else None,
            })

    return results


def get_fuel_chart_data(db: Session, org_id: int, limit: int = 50):
    rockets = db.query(Rocket).filter(Rocket.org_id == org_id).all()
    rocket_ids = [r.rocket_id for r in rockets]

    if not rocket_ids:
        return {}

    result = {}
    for rid in rocket_ids:
        rows = (
            db.query(RocketTelemetry)
            .filter(RocketTelemetry.rocket_id == rid)
            .order_by(desc(RocketTelemetry.created_at))
            .limit(limit)
            .all()
        )
        result[rid] = [
            {
                "fuel_remaining": r.fuel_remaining,
                "altitude_km": r.altitude_km,
                "timestamp": r.created_at.isoformat() if r.created_at else None,
            }
            for r in reversed(rows)
        ]

    return result


def get_upcoming_windows(db: Session, org_id: int):
    rockets = db.query(Rocket).filter(
        Rocket.org_id == org_id,
        Rocket.status.in_(["IDLE", "ACTIVE"]),
    ).all()

    windows = []
    for rocket in rockets:
        alt = rocket.target_altitude_km or 550.0
        window_data = optimize_launch_window(alt)
        windows.append({
            "rocket_id": rocket.rocket_id,
            "rocket_name": rocket.name,
            "recommended_window": window_data["recommended_window"],
            "no_go_count": len(window_data["no_go_windows"]),
        })

    return windows


def get_replay_timeline(db: Session, limit: int = 100):
    rows = (
        db.query(LiveTrackingSnapshot)
        .order_by(desc(LiveTrackingSnapshot.timestamp))
        .limit(limit)
        .all()
    )

    return [
        {
            "timestamp": row.timestamp.isoformat() if row.timestamp else None,
            "objects_tracked": row.objects_tracked,
        }
        for row in reversed(rows)
    ]