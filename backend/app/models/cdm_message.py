from sqlalchemy import Column, Integer, Float, DateTime, String
from datetime import datetime, timezone
from app.core.database import Base


class CDMMessage(Base):
    __tablename__ = "cdm_messages"

    id = Column(Integer, primary_key=True)

    collision_event_id = Column(Integer)
    probability_id = Column(Integer)

    object_a_id = Column(Integer)
    object_b_id = Column(Integer)

    miss_distance_km = Column(Float)
    collision_probability = Column(Float)

    delta_v_x = Column(Float)
    delta_v_y = Column(Float)
    delta_v_z = Column(Float)

    estimated_fuel_cost = Column(Float)

    severity = Column(String)
    tca = Column(DateTime)

    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))