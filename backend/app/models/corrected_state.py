from sqlalchemy import Column, Integer, Float, DateTime
from datetime import datetime, timezone
from app.core.database import Base


class CorrectedState(Base):
    __tablename__ = "corrected_states"

    id = Column(Integer, primary_key=True)
    tle_id = Column(Integer)

    raw_x = Column(Float)
    raw_y = Column(Float)
    raw_z = Column(Float)

    corrected_x = Column(Float)
    corrected_y = Column(Float)
    corrected_z = Column(Float)

    confidence_score = Column(Float, default=0.95)

    timestamp = Column(DateTime, default=lambda: datetime.now(timezone.utc))