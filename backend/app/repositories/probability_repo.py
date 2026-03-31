from app.models.collision_probability import CollisionProbability


def save_probability(db, event_id, result):
    row = CollisionProbability(
        collision_event_id=event_id,
        probability=result["probability"],
        confidence_low=result["confidence_low"],
        confidence_high=result["confidence_high"],
        samples=result["samples"]
    )

    db.add(row)
    db.commit()
    db.refresh(row)

    return row