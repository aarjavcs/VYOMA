def simulate_launch_mission(launch, shell_risk_score=0.3):
    base_risk = shell_risk_score

    altitude_factor = min(launch.target_altitude_km / 1000, 1)
    geo_factor = abs(launch.latitude) / 90

    launch_risk = min(base_risk + altitude_factor * 0.4 + geo_factor * 0.2, 1)

    safe_delay_minutes = 0

    if launch_risk > 0.7:
        safe_delay_minutes = 45
    elif launch_risk > 0.4:
        safe_delay_minutes = 20

    return {
        "risk_before": launch_risk,
        "risk_after": max(launch_risk - 0.25, 0),
        "fuel_delta": 2.5,
        "safe_delay_minutes": safe_delay_minutes
    }