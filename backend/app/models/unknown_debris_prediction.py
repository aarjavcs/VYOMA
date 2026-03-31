from sqlalchemy import Column, Integer, Float, DateTime
from datetime import datetime, timezone
from app.core.database import Base


class UnknownDebrisPrediction(Base):
    __tablename__ = "unknown_debris_predictions"

    id = Column(Integer, primary_key=True)

    x = Column(Float)
    y = Column(Float)
    z = Column(Float)

    predicted_x = Column(Float)
    predicted_y = Column(Float)
    predicted_z = Column(Float)

    uncertainty_radius_km = Column(Float)
    confidence_score = Column(Float)

    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))