"""Space Object Registry — catalog service for tracked objects."""
from sqlalchemy.orm import Session
from sqlalchemy import desc
from app.models.tle_snapshot import TLESnapshot


def get_all_objects(db: Session, limit: int = 100, offset: int = 0):
    objects = (
        db.query(TLESnapshot)
        .order_by(desc(TLESnapshot.id))
        .offset(offset)
        .limit(limit)
        .all()
    )

    return [
        {
            "id": obj.id,
            "object_name": obj.object_name,
            "object_type": obj.object_type,
            "estimated_altitude_km": obj.estimated_altitude_km,
        }
        for obj in objects
    ]


def get_object_by_name(db: Session, name: str):
    obj = db.query(TLESnapshot).filter(TLESnapshot.object_name.ilike(f"%{name}%")).first()
    if not obj:
        return None
    return {
        "id": obj.id,
        "object_name": obj.object_name,
        "line1": obj.line1,
        "line2": obj.line2,
        "object_type": obj.object_type,
        "estimated_altitude_km": obj.estimated_altitude_km,
    }


def get_object_count(db: Session):
    return db.query(TLESnapshot).count()
