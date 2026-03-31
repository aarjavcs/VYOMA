from sqlalchemy import Column, Integer, Float, DateTime, ForeignKey
from datetime import datetime, timezone
from app.core.database import Base


class PropagatedState(Base):
    __tablename__ = "propagated_states"

    id = Column(Integer, primary_key=True)
    tle_id = Column(Integer, ForeignKey("tle_snapshots.id"))

    x = Column(Float)
    y = Column(Float)
    z = Column(Float)

    vx = Column(Float)
    vy = Column(Float)
    vz = Column(Float)

    shell_risk_multiplier = Column(Float, default=1.0)

    timestamp = Column(DateTime, default=lambda: datetime.now(timezone.utc))