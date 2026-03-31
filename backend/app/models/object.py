from sqlalchemy import Column, Integer, Float, String, DateTime, ForeignKey
from datetime import datetime, timezone
from app.core.database import Base


class Rocket(Base):
    __tablename__ = "rockets"

    id = Column(Integer, primary_key=True, index=True)
    rocket_id = Column(String, unique=True, index=True, nullable=False)
    name = Column(String, nullable=False)
    org_id = Column(Integer, ForeignKey("organizations.id"), index=True, nullable=False)

    status = Column(String, default="IDLE")  # ACTIVE, IDLE, FAILED, DECOMMISSIONED
    orbit_altitude_km = Column(Float, nullable=True)
    target_altitude_km = Column(Float, nullable=True)
    launch_readiness = Column(Float, default=1.0)  # 0.0 to 1.0

    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))
