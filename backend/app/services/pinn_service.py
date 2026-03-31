"""
PINN Debris Prediction Service
Bug #14 fix: Guard against division by zero when r=0.
"""
import math

EARTH_MU = 398600.4418  # km^3/s^2


def predict_unknown_debris(x, y, z, vx, vy, vz, dt=60):
    r = math.sqrt(x**2 + y**2 + z**2)

    if r < 1e-6:
        return {
            "predicted_x": x,
            "predicted_y": y,
            "predicted_z": z,
            "uncertainty_radius_km": 120.0,
            "confidence_score": 0.0,
        }

    ax = -EARTH_MU * x / (r**3)
    ay = -EARTH_MU * y / (r**3)
    az = -EARTH_MU * z / (r**3)

    predicted_x = x + vx * dt + 0.5 * ax * dt**2
    predicted_y = y + vy * dt + 0.5 * ay * dt**2
    predicted_z = z + vz * dt + 0.5 * az * dt**2

    base_uncertainty = min(r * 0.005, 25)
    velocity_mag = math.sqrt(vx**2 + vy**2 + vz**2)
    drift_growth = velocity_mag * (dt / 60) * 2.0
    uncertainty = min(base_uncertainty + drift_growth, 120)

    return {
        "predicted_x": predicted_x,
        "predicted_y": predicted_y,
        "predicted_z": predicted_z,
        "uncertainty_radius_km": uncertainty,
        "confidence_score": 0.91,
    }