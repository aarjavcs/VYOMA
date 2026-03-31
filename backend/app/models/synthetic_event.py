from sqlalchemy import Column, Integer, Float, String, DateTime
from datetime import datetime, timezone
from app.core.database import Base


class SyntheticEvent(Base):
    __tablename__ = "synthetic_events"

    id = Column(Integer, primary_key=True, index=True)
    event_type = Column(String, nullable=False)  # COLLISION, NEAR_MISS, DEBRIS_CREATION
    object_a_name = Column(String)
    object_b_name = Column(String)
    closest_distance_km = Column(Float)
    relative_velocity_kms = Column(Float)
    altitude_km = Column(Float)
    severity = Column(String)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
