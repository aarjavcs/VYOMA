from datetime import datetime, timedelta, timezone
from sqlalchemy.orm import Session
from app.models.launch_request import LaunchRequest
from app.schemas.launch import LaunchCreate


def create_launch_request(db: Session, payload: LaunchCreate):
    launch = LaunchRequest(
        latitude=payload.latitude,
        longitude=payload.longitude,
        target_altitude_km=payload.target_altitude_km,
        launch_time=payload.launch_time or (datetime.now(timezone.utc) + timedelta(minutes=30))
    )

    db.add(launch)
    db.commit()
    db.refresh(launch)

    return launch