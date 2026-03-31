from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.auth_middleware import get_current_user
from app.models.collision_event import CollisionEvent
from app.services.probability_service import monte_carlo_probability
from app.repositories.probability_repo import save_probability

router = APIRouter(tags=["Collision Probability"])


@router.post("/collision/probability/{event_id}")
def calculate_probability(event_id: int, db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    event = db.query(CollisionEvent).filter(CollisionEvent.id == event_id).first()
    if not event:
        return {"error": "Collision event not found"}

    result = monte_carlo_probability(event.closest_distance_km)
    row = save_probability(db, event_id, result)

    return {
        "probability_id": row.id,
        "collision_probability": row.probability,
        "confidence_interval": [row.confidence_low, row.confidence_high],
        "samples": row.samples,
    }