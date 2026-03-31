from fastapi import APIRouter, Depends
from app.core.auth_middleware import get_current_user
from app.services.avoidance_service import get_avoidance_maneuver

router = APIRouter(tags=["PPO Avoidance"])


@router.post("/avoidance/ppo")
def avoidance_plan(current_user: dict = Depends(get_current_user)):
    return get_avoidance_maneuver()