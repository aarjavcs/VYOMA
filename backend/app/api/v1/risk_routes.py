from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.auth_middleware import get_current_user
from app.services.risk_field_service import build_risk_fields
from app.models.debris_risk_field import DebrisRiskField

router = APIRouter(tags=["Risk Fields"])


@router.post("/risk-fields/build")
def build_fields(db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    build_risk_fields(db)
    return {"message": "Risk fields generated successfully"}


@router.get("/risk-fields")
def get_fields(db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    fields = db.query(DebrisRiskField).all()
    return [
        {
            "id": f.id,
            "risk_score": f.risk_score,
            "risk_level": f.risk_level,
            "altitude_min": f.min_altitude_km,
            "altitude_max": f.max_altitude_km,
            "max_altitude_km": f.max_altitude_km,
            "object_count": f.object_count,
            "range": f"{f.min_altitude_km}-{f.max_altitude_km}",
        }
        for f in fields
    ]