from collections import defaultdict
from sqlalchemy.orm import Session
from app.models.tle_snapshot import TLESnapshot
from app.models.debris_risk_field import DebrisRiskField


def build_risk_fields(db: Session):
    altitude_bins = defaultdict(int)

    tles = db.query(TLESnapshot).all()

    for tle in tles:
        altitude = tle.estimated_altitude_km or 500
        bin_floor = int(altitude // 100) * 100
        altitude_bins[bin_floor] += 1

    db.query(DebrisRiskField).delete()

    for floor, count in altitude_bins.items():
        score = min(count / 100, 1.0)

        if score > 0.7:
            level = "HIGH"
        elif score > 0.3:
            level = "MEDIUM"
        else:
            level = "LOW"

        db.add(DebrisRiskField(
            min_altitude_km=floor,
            max_altitude_km=floor + 100,
            risk_score=score,
            risk_level=level,
            object_count=count
        ))

    db.commit()