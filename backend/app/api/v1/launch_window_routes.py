from fastapi import APIRouter
from app.services.launch_window_service import optimize_launch_window

router = APIRouter(tags=["Launch Window"])


@router.get("/launch-window/optimize")
def launch_window_optimize(target_altitude_km: float):
    return optimize_launch_window(target_altitude_km)