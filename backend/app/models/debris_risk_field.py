from sqlalchemy import Column, Integer, Float, String, DateTime
from datetime import datetime, timezone
from app.core.database import Base


class DebrisRiskField(Base):
    __tablename__ = "debris_risk_fields"

    id = Column(Integer, primary_key=True, index=True)

    min_altitude_km = Column(Float, nullable=False)
    max_altitude_km = Column(Float, nullable=False)

    risk_score = Column(Float, nullable=False)
    risk_level = Column(String, nullable=False)

    object_count = Column(Integer, default=0)

    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))