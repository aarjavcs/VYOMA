from pydantic import BaseModel
from typing import Optional


class MissionCreate(BaseModel):
    mission_name: str
    rocket_id: str
    target_altitude_km: Optional[float] = None
    status: str = "PLANNED"


class MissionUpdate(BaseModel):
    status: Optional[str] = None
    success_score: Optional[float] = None
    target_altitude_km: Optional[float] = None


class MissionResponse(BaseModel):
    id: int
    mission_name: str
    rocket_id: str
    org_id: int
    status: str
    target_altitude_km: Optional[float] = None
    success_score: Optional[float] = None
    launched_at: Optional[str] = None
    completed_at: Optional[str] = None
