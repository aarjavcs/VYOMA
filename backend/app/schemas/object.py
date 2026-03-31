from pydantic import BaseModel
from typing import Optional


class ObjectResponse(BaseModel):
    id: int
    object_name: str
    object_type: Optional[str] = None
    estimated_altitude_km: Optional[float] = None


class ObjectSearchRequest(BaseModel):
    name: str
    limit: int = 20
