from pydantic import BaseModel
from datetime import datetime
from typing import Optional

class LaunchCreate(BaseModel):
    latitude: float
    longitude: float
    target_altitude_km: float
    launch_time: Optional[datetime] = None