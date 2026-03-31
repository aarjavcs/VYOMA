from sqlalchemy import Column, Integer, Float, DateTime, String
from datetime import datetime, timezone
from app.core.database import Base


class CollisionEvent(Base):
    __tablename__ = "collision_events"

    id = Column(Integer, primary_key=True)
    object_a_id = Column(Integer)
    object_b_id = Column(Integer)

    closest_distance_km = Column(Float)
    tca = Column(DateTime)

    severity = Column(String)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))