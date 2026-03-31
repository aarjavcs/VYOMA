from datetime import datetime, timezone
from app.services.tle_fetcher import fetch_tle_data
from app.core.database import SessionLocal
from app.models.live_tracking import LiveTrackingSnapshot


latest_live_snapshot = {
    "timestamp": None,
    "objects_tracked": 0,
}


def poll_live_tle():
    try:
        tle_data = fetch_tle_data()

        object_count = len(tle_data.get("data", []))

        latest_live_snapshot["timestamp"] = datetime.now(timezone.utc).isoformat()
        latest_live_snapshot["objects_tracked"] = object_count

        db = SessionLocal()
        try:
            row = LiveTrackingSnapshot(objects_tracked=object_count)
            db.add(row)
            db.commit()
        finally:
            db.close()

    except Exception as e:
        latest_live_snapshot["timestamp"] = datetime.now(timezone.utc).isoformat()
        latest_live_snapshot["error"] = str(e)

    return latest_live_snapshot