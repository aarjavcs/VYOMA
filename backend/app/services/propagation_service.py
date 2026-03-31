from sgp4.api import Satrec, jday
from datetime import datetime, timedelta, timezone


def propagate_tle(line1, line2, minutes_ahead=60):
    sat = Satrec.twoline2rv(line1, line2)

    results = []
    now = datetime.now(timezone.utc)

    for minute in range(minutes_ahead):
        future = now + timedelta(minutes=minute)

        jd, fr = jday(
            future.year,
            future.month,
            future.day,
            future.hour,
            future.minute,
            future.second
        )

        error, r, v = sat.sgp4(jd, fr)

        if error == 0:
            altitude = (r[0]**2 + r[1]**2 + r[2]**2) ** 0.5 - 6371

            if 500 <= altitude <= 600:
                risk = 1.5
            elif 700 <= altitude <= 900:
                risk = 1.2
            else:
                risk = 1.0

            results.append({
                "x": r[0],
                "y": r[1],
                "z": r[2],
                "vx": v[0],
                "vy": v[1],
                "vz": v[2],
                "risk": risk,
                "timestamp": future
            })

    return results