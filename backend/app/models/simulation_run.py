from sqlalchemy import Column, Integer, Float, DateTime
from datetime import datetime, timezone
from app.core.database import Base


class SimulationRun(Base):
    __tablename__ = "simulation_runs"

    id = Column(Integer, primary_key=True)

    collision_event_id = Column(Integer)

    risk_before = Column(Float)
    risk_after = Column(Float)

    delta_v_x = Column(Float)
    delta_v_y = Column(Float)
    delta_v_z = Column(Float)

    fuel_delta = Column(Float)

    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))