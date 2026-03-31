from pydantic import BaseModel
from typing import Optional, List


class RocketLive(BaseModel):
    rocket_id: str
    name: str
    status: str
    altitude_km: Optional[float] = None
    velocity_kms: Optional[float] = None
    fuel_remaining: Optional[float] = None
    route_deviation_km: Optional[float] = None
    failure_probability: Optional[float] = None
    timestamp: Optional[str] = None


class TelemetryPoint(BaseModel):
    altitude_km: Optional[float] = None
    velocity_kms: Optional[float] = None
    fuel_remaining: Optional[float] = None
    route_deviation_km: Optional[float] = None
    failure_probability: Optional[float] = None
    timestamp: Optional[str] = None


class CollisionInfo(BaseModel):
    collision_probability: Optional[float] = None
    confidence_low: Optional[float] = None
    confidence_high: Optional[float] = None
    closest_event_severity: Optional[str] = None
    miss_distance_km: Optional[float] = None


class StageDebrisEvent(BaseModel):
    type: str
    altitude_km: float
    timestamp: Optional[str] = None


class ManeuverRecommendation(BaseModel):
    delta_v_x: float
    delta_v_y: float
    delta_v_z: float
    estimated_fuel_cost: float
    risk_reduction: Optional[float] = None


class WhatIfRequest(BaseModel):
    target_altitude_km: Optional[float] = None
    latitude: Optional[float] = 28.6
    longitude: Optional[float] = 77.2


class WhatIfResponse(BaseModel):
    scenario: str
    risk_before: float
    risk_after: float
    fuel_delta: float
    safe_delay_minutes: int
    maneuver: ManeuverRecommendation
