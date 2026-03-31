from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.auth_middleware import get_current_user
from app.models.launch_request import LaunchRequest
from app.services.digital_twin_service import simulate_launch_mission
from app.repositories.simulation_repo import save_simulation

router = APIRouter(tags=["Launch Digital Twin"])


@router.post("/simulate/launch/{mission_id}")
def simulate_launch(mission_id: int, db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    mission = db.query(LaunchRequest).filter(LaunchRequest.id == mission_id).first()
    if not mission:
        return {"error": "Mission not found"}

    result = simulate_launch_mission(mission)
    dummy_maneuver = {"delta_v_x": 0.2, "delta_v_y": 0.1, "delta_v_z": 0.3}
    row = save_simulation(db, mission_id, result, dummy_maneuver)

    return {
        "simulation_id": row.id, "mission_id": mission_id,
        "risk_before": row.risk_before, "risk_after": row.risk_after,
        "fuel_delta": row.fuel_delta, "safe_delay_minutes": result["safe_delay_minutes"],
    }


@router.post("/simulate/whatif/{mission_id}")
def simulate_whatif(mission_id: int, db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    mission = db.query(LaunchRequest).filter(LaunchRequest.id == mission_id).first()
    if not mission:
        return {"error": "Mission not found"}

    result = simulate_launch_mission(mission)
    result["risk_after"] = max(result["risk_before"] - 0.4, 0)
    result["fuel_delta"] = 3.2
    result["safe_delay_minutes"] = max(result["safe_delay_minutes"] - 10, 0)

    dummy_maneuver = {"delta_v_x": 0.35, "delta_v_y": 0.15, "delta_v_z": 0.45}
    row = save_simulation(db, mission_id, result, dummy_maneuver)

    return {
        "simulation_id": row.id, "mission_id": mission_id, "scenario": "what_if_orbit_shift",
        "risk_before": row.risk_before, "risk_after": row.risk_after,
        "fuel_delta": row.fuel_delta, "safe_delay_minutes": result["safe_delay_minutes"],
    }