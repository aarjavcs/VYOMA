from sqlalchemy import Column, Integer, Float, String, DateTime, ForeignKey
from datetime import datetime, timezone
from app.core.database import Base


class RocketTelemetry(Base):
    __tablename__ = "rocket_telemetry"

    id = Column(Integer, primary_key=True, index=True)
    rocket_id = Column(String, ForeignKey("rockets.rocket_id"), index=True)
    user_id = Column(Integer, ForeignKey("users.id"), index=True)
    org_id = Column(Integer, ForeignKey("organizations.id"), index=True, nullable=True)
    mission_id = Column(Integer, ForeignKey("missions.id"), nullable=True)

    altitude_km = Column(Float)
    velocity_kms = Column(Float)
    fuel_remaining = Column(Float)
    route_deviation_km = Column(Float)
    failure_probability = Column(Float)

    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))