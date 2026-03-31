"""
TLE Repository
Bug #5 fix: Compute altitude from TLE mean motion instead of hardcoding 500.
"""
import math
from sqlalchemy.orm import Session
from app.models.tle_snapshot import TLESnapshot
from app.services.classification_service import classify_object

EARTH_MU = 398600.4418  # km^3/s^2
EARTH_RADIUS = 6371.0   # km


def estimate_altitude_from_tle(line2: str) -> float:
    try:
        mean_motion = float(line2[52:63].strip())
        if mean_motion <= 0:
            return 500.0
        orbital_period_seconds = 86400.0 / mean_motion
        semi_major_axis = (EARTH_MU * (orbital_period_seconds / (2 * math.pi)) ** 2) ** (1 / 3)
        altitude = semi_major_axis - EARTH_RADIUS
        return round(max(altitude, 0), 2)
    except (ValueError, IndexError):
        return 500.0


def save_tles(db: Session, tle_objects: list):
    for tle in tle_objects:
        object_type = classify_object(tle["object_name"])
        altitude = estimate_altitude_from_tle(tle["line2"])

        db_obj = TLESnapshot(
            object_name=tle["object_name"],
            line1=tle["line1"],
            line2=tle["line2"],
            object_type=object_type,
            estimated_altitude_km=altitude,
        )

        db.add(db_obj)

    db.commit()