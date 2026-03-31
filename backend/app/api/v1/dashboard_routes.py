from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.auth_middleware import get_current_user
from app.services.dashboard_service import (
    get_dashboard_stats,
    get_collision_trend,
    get_recent_alerts,
    get_live_telemetry_status,
    get_fuel_chart_data,
    get_upcoming_windows,
    get_replay_timeline,
)

router = APIRouter(tags=["Dashboard"])


@router.get("/dashboard/stats")
def dashboard_stats(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return get_dashboard_stats(db, current_user["org_id"])


@router.get("/dashboard/collision-trend")
def dashboard_collision_trend(
    limit: int = 30,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return get_collision_trend(db, current_user["org_id"], limit)


@router.get("/dashboard/alerts")
def dashboard_alerts(
    limit: int = 20,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return get_recent_alerts(db, current_user["org_id"], limit)


@router.get("/dashboard/telemetry-status")
def dashboard_telemetry_status(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return get_live_telemetry_status(db, current_user["org_id"])


@router.get("/dashboard/fuel-chart")
def dashboard_fuel_chart(
    limit: int = 50,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return get_fuel_chart_data(db, current_user["org_id"], limit)


@router.get("/dashboard/launch-windows")
def dashboard_launch_windows(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return get_upcoming_windows(db, current_user["org_id"])


@router.get("/dashboard/replay-timeline")
def dashboard_replay_timeline(
    limit: int = 100,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    return get_replay_timeline(db, limit)