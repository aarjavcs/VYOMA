from app.models.simulation_run import SimulationRun


def save_simulation(db, event_id, result, maneuver):
    row = SimulationRun(
        collision_event_id=event_id,
        risk_before=result["risk_before"],
        risk_after=result["risk_after"],
        delta_v_x=maneuver["delta_v_x"],
        delta_v_y=maneuver["delta_v_y"],
        delta_v_z=maneuver["delta_v_z"],
        fuel_delta=result["fuel_delta"]
    )

    db.add(row)
    db.commit()
    db.refresh(row)

    return row