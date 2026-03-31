"""
PPO Avoidance Service — lazy-loaded to avoid blocking server startup.
Bug #1 fix: model.learn() was running at import time.
"""
_model = None
_env = None


def _get_model():
    global _model, _env
    if _model is None:
        from stable_baselines3 import PPO
        from app.services.ppo_env import OrbitAvoidanceEnv

        _env = OrbitAvoidanceEnv()
        _model = PPO("MlpPolicy", _env, verbose=0)
        _model.learn(total_timesteps=5000)
    return _model, _env


def get_avoidance_maneuver():
    model, env = _get_model()
    obs, _ = env.reset()
    action, _ = model.predict(obs)

    return {
        "delta_v_x": round(float(action[0]), 6),
        "delta_v_y": round(float(action[1]), 6),
        "delta_v_z": round(float(action[2]), 6),
        "estimated_fuel_cost": round(float(abs(action).sum()), 6),
    }