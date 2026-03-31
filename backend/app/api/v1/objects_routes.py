from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.auth_middleware import get_current_user
from app.services.object_registry import get_all_objects, get_object_by_name, get_object_count

router = APIRouter(tags=["Space Objects"])


@router.get("/objects")
def list_objects(limit: int = 100, offset: int = 0, db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    return {
        "objects": get_all_objects(db, limit, offset),
        "total": get_object_count(db),
    }


@router.get("/objects/search")
def search_object(name: str, db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    result = get_object_by_name(db, name)
    if not result:
        return {"error": "Object not found"}
    return result
