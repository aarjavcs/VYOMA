"""
Alert Escalation Service
Bug #3 fix: get_action uses .get() with fallback.
Bug #4 fix: severity param is now used as default, only overridden by distance.
"""
from datetime import datetime, timezone


def escalate_alert(miss_distance_km: float, severity: str = None):
    if miss_distance_km < 1:
        computed_severity = "CRITICAL"
    elif miss_distance_km < 5:
        computed_severity = "HIGH"
    elif miss_distance_km < 20:
        computed_severity = "MEDIUM"
    else:
        computed_severity = "LOW"

    final_severity = computed_severity if computed_severity != "LOW" else (severity or computed_severity)

    return {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "severity": final_severity,
        "miss_distance_km": miss_distance_km,
        "action": get_action(final_severity),
    }


def get_action(severity: str):
    actions = {
        "LOW": "Monitor only",
        "MEDIUM": "Notify operators",
        "HIGH": "Prepare maneuver",
        "CRITICAL": "Immediate avoidance burn",
    }
    return actions.get(severity, "Monitor only")