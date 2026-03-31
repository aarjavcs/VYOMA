from app.models.collision_event import CollisionEvent


def save_collision(db, object_a_id, object_b_id, result):
    event = CollisionEvent(
        object_a_id=object_a_id,
        object_b_id=object_b_id,
        closest_distance_km=result["closest_distance_km"],
        tca=result["tca"],
        severity=result["severity"]
    )

    db.add(event)
    db.commit()
    db.refresh(event)

    return event