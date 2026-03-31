from sqlalchemy import Column, Integer, DateTime
from datetime import datetime, timezone
from app.core.database import Base


class LiveTrackingSnapshot(Base):
    __tablename__ = "live_tracking_snapshots"

    id = Column(Integer, primary_key=True, index=True)
    timestamp = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    objects_tracked = Column(Integer)