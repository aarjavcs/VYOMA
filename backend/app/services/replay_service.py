from app.services.live_tracker_service import latest_live_snapshot
from sqlalchemy.orm import Session
from app.models.live_tracking import LiveTrackingSnapshot


def get_replay_snapshot():
    return {
        "replay_timestamp": latest_live_snapshot["timestamp"],
        "tracked_objects": latest_live_snapshot["objects_tracked"]
    }



def get_replay_history(db: Session, limit: int = 100):
    rows = (
        db.query(LiveTrackingSnapshot)
        .order_by(LiveTrackingSnapshot.timestamp.desc())
        .limit(limit)
        .all()
    )

    return [
        {
            "timestamp": row.timestamp.isoformat(),
            "objects_tracked": row.objects_tracked
        }
        for row in rows
    ]