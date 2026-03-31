from sqlalchemy import Column, Integer, String, DateTime, Float
from datetime import datetime, timezone
from app.core.database import Base


class TLESnapshot(Base):
    __tablename__ = "tle_snapshots"

    id = Column(Integer, primary_key=True, index=True)
    object_name = Column(String, nullable=False)
    line1 = Column(String, nullable=False)
    line2 = Column(String, nullable=False)

    object_type = Column(String, default="UNKNOWN")
    estimated_altitude_km = Column(Float, nullable=True)

    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))