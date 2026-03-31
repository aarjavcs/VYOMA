from sqlalchemy.orm import Session
from sqlalchemy import func, desc

from app.models.user import User
from app.models.organization import Organization
from app.models.object import Rocket
from app.models.mission import Mission
from app.models.collision_event import CollisionEvent
from app.models.cdm_message import CDMMessage
from app.models.telemetry import RocketTelemetry
from app.models.debris_risk_field import DebrisRiskField
from app.services.launch_window_service import optimize_launch_window


def get_platform_stats(db: Session):
    total_users = db.query(func.count(User.id)).scalar() or 0
    total_orgs = db.query(func.count(Organization.id)).scalar() or 0
    total_rockets = db.query(func.count(Rocket.id)).scalar() or 0
    total_missions = db.query(func.count(Mission.id)).scalar() or 0
    active_missions = (
        db.query(func.count(Mission.id))
        .filter(Mission.status == "ACTIVE")
        .scalar()
        or 0
    )
    total_collision_events = db.query(func.count(CollisionEvent.id)).scalar() or 0
    total_cdm_alerts = db.query(func.count(CDMMessage.id)).scalar() or 0

    return {
        "total_users": total_users,
        "total_organizations": total_orgs,
        "total_rockets": total_rockets,
        "active_missions": active_missions,
        "total_missions": total_missions,
        "total_collision_events": total_collision_events,
        "total_cdm_alerts": total_cdm_alerts,
    }


def get_mission_trends(db: Session):
    missions = db.query(Mission).all()

    buckets = {}
    for m in missions:
        period = m.created_at.strftime("%Y-%m") if m.created_at else "unknown"
        if period not in buckets:
            buckets[period] = {"planned": 0, "active": 0, "success": 0, "failed": 0}

        status_key = m.status.lower() if m.status else "planned"
        if status_key in buckets[period]:
            buckets[period][status_key] += 1

    return [
        {
            "period": period,
            "planned": data["planned"],
            "active": data["active"],
            "success": data["success"],
            "failed": data["failed"],
        }
        for period, data in sorted(buckets.items())
    ]


def get_fleet_comparison(db: Session):
    orgs = db.query(Organization).all()
    results = []

    for org in orgs:
        rockets = db.query(Rocket).filter(Rocket.org_id == org.id).all()
        total = len(rockets)
        active = sum(1 for r in rockets if r.status == "ACTIVE")
        failed = sum(1 for r in rockets if r.status == "FAILED")

        rocket_ids = [r.rocket_id for r in rockets]
        avg_fuel = 0.0
        if rocket_ids:
            fuels = []
            for rid in rocket_ids:
                latest = (
                    db.query(RocketTelemetry)
                    .filter(RocketTelemetry.rocket_id == rid)
                    .order_by(desc(RocketTelemetry.created_at))
                    .first()
                )
                if latest and latest.fuel_remaining is not None:
                    fuels.append(latest.fuel_remaining)
            avg_fuel = round(sum(fuels) / len(fuels), 2) if fuels else 0

        readiness = round(sum(r.launch_readiness or 0 for r in rockets) / total, 2) if total else 0
        health_score = round(min(100, readiness * 40 + (avg_fuel / 100) * 30 + (active / total * 30 if total else 0) - failed * 15), 1)

        results.append({
            "org_id": org.id,
            "org_name": org.name,
            "total_rockets": total,
            "active": active,
            "failed": failed,
            "avg_fuel": avg_fuel,
            "health_score": max(0, health_score),
        })

    return results


def get_risk_heatmap(db: Session):
    fields = db.query(DebrisRiskField).order_by(DebrisRiskField.min_altitude_km).all()

    return [
        {
            "altitude_min": f.min_altitude_km,
            "altitude_max": f.max_altitude_km,
            "risk_score": f.risk_score,
            "risk_level": f.risk_level,
            "object_count": f.object_count or 0,
        }
        for f in fields
    ]


def get_debris_shell_zones(db: Session):
    fields = db.query(DebrisRiskField).order_by(desc(DebrisRiskField.risk_score)).all()

    shell_names = {
        200: "LEO-Low", 300: "LEO-Mid", 400: "LEO-Upper",
        500: "Starlink Belt", 600: "Sun-Sync", 700: "Polar",
        800: "A-Train", 900: "LEO-High", 1000: "MEO-Transition",
    }

    return [
        {
            "shell_name": shell_names.get(int(f.min_altitude_km), f"Shell-{int(f.min_altitude_km)}"),
            "altitude_range": f"{int(f.min_altitude_km)}-{int(f.max_altitude_km)} km",
            "density": f.object_count or 0,
            "risk_level": f.risk_level,
            "risk_score": f.risk_score,
        }
        for f in fields
    ]


def get_launch_safe_windows(db: Session):
    altitudes = [400, 500, 550, 600, 700, 800]
    all_windows = []

    for alt in altitudes:
        result = optimize_launch_window(float(alt))
        for w in result["all_windows"]:
            all_windows.append({
                "altitude_km": alt,
                "launch_time": w["launch_time"],
                "risk_score": w["risk_score"],
                "status": w["status"],
            })

    return all_windows
