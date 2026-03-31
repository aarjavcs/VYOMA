from app.models.propagated_state import PropagatedState


def save_states(db, tle_id, states):
    for s in states:
        db.add(PropagatedState(
            tle_id=tle_id,
            x=s["x"],
            y=s["y"],
            z=s["z"],
            vx=s["vx"],
            vy=s["vy"],
            vz=s["vz"],
            shell_risk_multiplier=s["risk"],
            timestamp=s["timestamp"]
        ))

    db.commit()