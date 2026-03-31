from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from pydantic import BaseModel
from app.core.database import get_db
from app.core.auth_middleware import get_current_user
from app.services.pinn_service import predict_unknown_debris
from app.repositories.pinn_repo import save_unknown_prediction

router = APIRouter(tags=["PINN Unknown Debris"])


class UnknownDebrisInput(BaseModel):
    x: float
    y: float
    z: float
    vx: float
    vy: float
    vz: float


@router.post("/unknown/predict")
def predict_unknown(payload: UnknownDebrisInput, db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    result = predict_unknown_debris(payload.x, payload.y, payload.z, payload.vx, payload.vy, payload.vz)
    row = save_unknown_prediction(db, payload.x, payload.y, payload.z, result)

    return {
        "prediction_id": row.id,
        "predicted_position": {"x": row.predicted_x, "y": row.predicted_y, "z": row.predicted_z},
        "uncertainty_radius_km": row.uncertainty_radius_km,
        "confidence_score": row.confidence_score,
    }