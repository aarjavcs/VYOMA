from pydantic import BaseModel
from typing import Optional


class CDMResponse(BaseModel):
    cdm_id: int
    collision_probability: float
    miss_distance_km: Optional[float] = None
    severity: Optional[str] = None
    tca: Optional[str] = None
    fuel_cost: Optional[float] = None
    delta_v_x: Optional[float] = None
    delta_v_y: Optional[float] = None
    delta_v_z: Optional[float] = None


class CDMGenerateRequest(BaseModel):
    event_id: int
