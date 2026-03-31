from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.auth_middleware import get_current_user
from app.services.tle_fetcher import fetch_tle_data
from app.repositories.tle_repo import save_tles
from app.schemas.tle import TLEIngestResponse
from app.models.tle_snapshot import TLESnapshot

router = APIRouter(tags=["TLE"])


@router.post("/tle/ingest", response_model=TLEIngestResponse)
def ingest_tle(db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    result = fetch_tle_data()
    if "error" in result:
        return {"saved_objects": 0}

    tle_data = result["data"]
    save_tles(db, tle_data)
    return {"saved_objects": len(tle_data)}


@router.get("/tle/latest")
def get_latest_tle(db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    tle = db.query(TLESnapshot).order_by(TLESnapshot.id.desc()).first()
    if not tle:
        return {"error": "No TLE found"}

    return {"tle_id": tle.id, "object_name": tle.object_name}