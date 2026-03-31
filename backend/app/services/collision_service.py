"""
Collision Detection Service
Bug #15 fix: Guard for empty input lists.
"""
from math import sqrt


def calculate_distance(a, b):
    return sqrt(
        (a.x - b.x) ** 2 +
        (a.y - b.y) ** 2 +
        (a.z - b.z) ** 2
    )


def detect_collision(states_a, states_b):
    if not states_a or not states_b:
        return {
            "closest_distance_km": float("inf"),
            "tca": None,
            "severity": "NONE",
        }

    closest = None
    closest_distance = float("inf")
    tca = None

    for sa, sb in zip(states_a, states_b):
        d = calculate_distance(sa, sb)

        if d < closest_distance:
            closest_distance = d
            closest = (sa, sb)
            tca = sa.timestamp

    if closest_distance < 5:
        severity = "CRITICAL"
    elif closest_distance < 20:
        severity = "MEDIUM"
    else:
        severity = "LOW"

    return {
        "closest_distance_km": closest_distance,
        "tca": tca,
        "severity": severity,
    }