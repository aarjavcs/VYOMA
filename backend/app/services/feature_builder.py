"""ML Feature Builder — constructs feature vectors from telemetry and orbital data."""
import numpy as np


def build_collision_features(state_a, state_b):
    pos_a = np.array([state_a.x, state_a.y, state_a.z])
    pos_b = np.array([state_b.x, state_b.y, state_b.z])
    vel_a = np.array([state_a.vx, state_a.vy, state_a.vz])
    vel_b = np.array([state_b.vx, state_b.vy, state_b.vz])

    distance = np.linalg.norm(pos_a - pos_b)
    relative_velocity = np.linalg.norm(vel_a - vel_b)
    altitude_a = np.linalg.norm(pos_a) - 6371.0
    altitude_b = np.linalg.norm(pos_b) - 6371.0

    return {
        "distance_km": float(distance),
        "relative_velocity_kms": float(relative_velocity),
        "altitude_a_km": float(altitude_a),
        "altitude_b_km": float(altitude_b),
        "feature_vector": [
            float(distance),
            float(relative_velocity),
            float(altitude_a),
            float(altitude_b),
            float(np.dot(vel_a, vel_b)),
            float(abs(altitude_a - altitude_b)),
        ],
    }


def build_telemetry_features(telemetry_row):
    return {
        "feature_vector": [
            telemetry_row.altitude_km or 0,
            telemetry_row.velocity_kms or 0,
            telemetry_row.fuel_remaining or 0,
            telemetry_row.route_deviation_km or 0,
            telemetry_row.failure_probability or 0,
        ],
    }
