from sqlalchemy import Column, Integer, Float, DateTime
from datetime import datetime, timezone
from app.core.database import Base


class CollisionProbability(Base):
    __tablename__ = "collision_probabilities"

    id = Column(Integer, primary_key=True)
    collision_event_id = Column(Integer)

    probability = Column(Float)
    confidence_low = Column(Float)
    confidence_high = Column(Float)

    samples = Column(Integer, default=5000)

    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))