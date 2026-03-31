from datetime import datetime, timedelta, timezone


def get_window_status(risk_score: float):
    if risk_score >= 0.75:
        return "NO_GO"
    elif risk_score >= 0.3:
        return "CAUTION"
    return "SAFE"


def optimize_launch_window(target_altitude_km: float):
    windows = []
    now = datetime.now(timezone.utc)

    # Make risk dynamically scale depending on orbit congestion (LEO > 0.75 triggers NO_GO)
    if 500 <= target_altitude_km <= 600:
        base_risk = 0.88  # Heavily congested Starlink shell
    elif 400 <= target_altitude_km < 500:
        base_risk = 0.65  # ISS altitude
    else:
        base_risk = 0.40  # Less congested

    for i in range(6):
        start_time = now + timedelta(minutes=i * 15)
        end_time = start_time + timedelta(minutes=15)

        time_bonus = i * 0.12  # Space clears up slightly over time
        risk_score = max(0.05, base_risk - time_bonus)

        ascent_corridor_risk = round(risk_score * 0.85, 3)
        status = get_window_status(risk_score)

        windows.append({
            "start": start_time.isoformat(),
            "end": end_time.isoformat(),
            "risk_score": round(risk_score, 3),
            "ascent_corridor_risk": ascent_corridor_risk,
            "status": status
        })

    safest = min(windows, key=lambda x: x["risk_score"])

    no_go_windows = [w for w in windows if w["status"] == "NO_GO"]

    return {
        "recommended_window": safest,
        "all_windows": windows,
        "no_go_windows": no_go_windows
    }