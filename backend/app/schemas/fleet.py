from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime


class RocketRegister(BaseModel):
    rocket_id: str
    name: str
    target_altitude_km: Optional[float] = None
    orbit_altitude_km: Optional[float] = None


class RocketCard(BaseModel):
    rocket_id: str
    name: str
    status: str
    orbit_altitude_km: Optional[float] = None
    target_altitude_km: Optional[float] = None
    launch_readiness: float = 1.0
    fuel_remaining: Optional[float] = None
    failure_probability: Optional[float] = None
    debris_shell_risk: Optional[str] = None
    mission_health: Optional[str] = None


class FleetHealthScore(BaseModel):
    org_id: int
    health_score: float
    total_rockets: int
    active: int
    failed: int
    avg_readiness: float
    avg_fuel: float


class FleetResponse(BaseModel):
    rockets: List[RocketCard]
    fleet_health: FleetHealthScore
