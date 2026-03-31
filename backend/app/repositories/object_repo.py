"""Space Object (TLE Snapshot) Repository."""
from sqlalchemy.orm import Session
from sqlalchemy import desc
from app.models.tle_snapshot import TLESnapshot


def get_all_objects(db: Session, limit: int = 100, offset: int = 0):
    return db.query(TLESnapshot).order_by(desc(TLESnapshot.id)).offset(offset).limit(limit).all()


def get_object_by_id(db: Session, obj_id: int):
    return db.query(TLESnapshot).filter(TLESnapshot.id == obj_id).first()


def search_objects(db: Session, name: str, limit: int = 20):
    return (
        db.query(TLESnapshot)
        .filter(TLESnapshot.object_name.ilike(f"%{name}%"))
        .limit(limit)
        .all()
    )


def count_objects(db: Session):
    return db.query(TLESnapshot).count()
