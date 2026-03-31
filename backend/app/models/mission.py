from sqlalchemy import Column, Integer, Float, String, DateTime, ForeignKey
from datetime import datetime, timezone
from app.core.database import Base


class Mission(Base):
    __tablename__ = "missions"

    id = Column(Integer, primary_key=True, index=True)
    mission_name = Column(String, nullable=False)
    rocket_id = Column(String, ForeignKey("rockets.rocket_id"), index=True, nullable=False)
    org_id = Column(Integer, ForeignKey("organizations.id"), index=True, nullable=False)

    status = Column(String, default="PLANNED")  # PLANNED, ACTIVE, SUCCESS, FAILED
    target_altitude_km = Column(Float, nullable=True)
    success_score = Column(Float, nullable=True)  # 0.0 to 1.0

    launched_at = Column(DateTime, nullable=True)
    completed_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
