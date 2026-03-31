from pydantic import BaseModel
from typing import Optional, List


class PlatformStats(BaseModel):
    total_users: int
    total_organizations: int
    total_rockets: int
    active_missions: int
    total_missions: int
    total_collision_events: int
    total_cdm_alerts: int


class MissionTrend(BaseModel):
    period: str
    planned: int
    active: int
    success: int
    failed: int


class FleetComparison(BaseModel):
    org_id: int
    org_name: str
    total_rockets: int
    active: int
    failed: int
    avg_fuel: float
    health_score: float


class RiskHeatmapCell(BaseModel):
    altitude_min: float
    altitude_max: float
    risk_score: float
    risk_level: str
    object_count: int


class DebrisZone(BaseModel):
    shell_name: str
    altitude_range: str
    density: int
    risk_level: str
    risk_score: float


class SafeWindow(BaseModel):
    altitude_km: float
    launch_time: str
    risk_score: float
    status: str
