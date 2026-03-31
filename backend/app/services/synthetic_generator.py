"""Synthetic collision event generator for training data."""
import random
from datetime import datetime, timezone
from sqlalchemy.orm import Session
from app.models.synthetic_event import SyntheticEvent


OBJECT_NAMES = [
    "ISS (ZARYA)", "COSMOS 2251 DEB", "FENGYUN 1C DEB",
    "STARLINK-1234", "IRIDIUM 33 DEB", "CZ-6A DEB",
    "MICROSAT-R DEB", "SL-16 R/B", "NOAA 17",
]


def generate_synthetic_events(db: Session, count: int = 50):
    events = []
    for _ in range(count):
        distance = random.uniform(0.1, 100.0)
        if distance < 1:
            severity = "CRITICAL"
        elif distance < 5:
            severity = "HIGH"
        elif distance < 20:
            severity = "MEDIUM"
        else:
            severity = "LOW"

        event = SyntheticEvent(
            event_type=random.choice(["COLLISION", "NEAR_MISS", "DEBRIS_CREATION"]),
            object_a_name=random.choice(OBJECT_NAMES),
            object_b_name=random.choice(OBJECT_NAMES),
            closest_distance_km=round(distance, 3),
            relative_velocity_kms=round(random.uniform(0.5, 15.0), 3),
            altitude_km=round(random.uniform(200, 1200), 2),
            severity=severity,
        )
        events.append(event)
        db.add(event)

    db.commit()
    return {"generated": len(events)}
