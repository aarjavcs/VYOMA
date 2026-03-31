from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.auth_middleware import get_current_user
from app.services.admin_service import (
    get_platform_stats,
    get_mission_trends,
    get_fleet_comparison,
    get_risk_heatmap,
    get_debris_shell_zones,
    get_launch_safe_windows,
)

router = APIRouter(tags=["Admin Analytics"])


@router.get("/admin/stats")
def admin_stats(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return get_platform_stats(db)


@router.get("/admin/mission-trends")
def admin_mission_trends(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return get_mission_trends(db)


@router.get("/admin/fleet-comparison")
def admin_fleet_comparison(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return get_fleet_comparison(db)


@router.get("/admin/risk-heatmap")
def admin_risk_heatmap(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return get_risk_heatmap(db)


@router.get("/admin/debris-zones")
def admin_debris_zones(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return get_debris_shell_zones(db)


@router.get("/admin/safe-windows")
def admin_safe_windows(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return get_launch_safe_windows(db)
