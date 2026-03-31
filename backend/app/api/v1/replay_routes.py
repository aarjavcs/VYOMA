from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.services.replay_service import (
    get_replay_snapshot,
    get_replay_history,
)

router = APIRouter(tags=["Replay Timeline"])


@router.get("/replay/latest")
def replay_latest():
    return get_replay_snapshot()


@router.get("/replay/history")
def replay_history(limit: int = 100, db: Session = Depends(get_db)):
    return get_replay_history(db, limit)