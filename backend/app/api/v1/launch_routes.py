from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.auth_middleware import get_current_user
from app.schemas.launch import LaunchCreate
from app.services.launch_input_service import create_launch_request

router = APIRouter(tags=["Launch"])


@router.post("/launch/request")
def create_launch(payload: LaunchCreate, db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    launch = create_launch_request(db, payload)
    return {"mission_id": launch.id, "message": "Launch request saved successfully"}