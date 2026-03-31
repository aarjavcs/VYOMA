"""Launch Request Repository."""
from sqlalchemy.orm import Session
from app.models.launch_request import LaunchRequest


def save_launch_request(db: Session, data: dict):
    row = LaunchRequest(
        latitude=data["latitude"],
        longitude=data["longitude"],
        target_altitude_km=data["target_altitude_km"],
        launch_time=data["launch_time"],
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def get_launch_request(db: Session, request_id: int):
    return db.query(LaunchRequest).filter(LaunchRequest.id == request_id).first()


def get_all_launch_requests(db: Session, limit: int = 50):
    return db.query(LaunchRequest).order_by(LaunchRequest.id.desc()).limit(limit).all()
