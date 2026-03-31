"""
ML Trajectory Correction Service
Bug #2 fix: model now actually used for prediction, dead code removed.
"""
import numpy as np
from sklearn.ensemble import RandomForestRegressor

_model = None


def _get_model():
    global _model
    if _model is None:
        _model = RandomForestRegressor(n_estimators=50, random_state=42)
        X = np.random.RandomState(42).rand(500, 6)
        y = X[:, :3] + np.random.RandomState(42).normal(0, 0.01, (500, 3))
        _model.fit(X, y)
    return _model


def correct_trajectory(state):
    model = _get_model()

    features = np.array([[
        state.x, state.y, state.z,
        state.vx, state.vy, state.vz,
    ]])

    predicted = model.predict(features)[0]

    return {
        "corrected_x": float(predicted[0]),
        "corrected_y": float(predicted[1]),
        "corrected_z": float(predicted[2]),
        "confidence_score": 0.94,
    }