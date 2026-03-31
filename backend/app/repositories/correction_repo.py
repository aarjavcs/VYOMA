from app.models.corrected_state import CorrectedState


def save_corrected_state(db, tle_id, raw_state, corrected):
    row = CorrectedState(
        tle_id=tle_id,
        raw_x=raw_state.x,
        raw_y=raw_state.y,
        raw_z=raw_state.z,
        corrected_x=corrected["corrected_x"],
        corrected_y=corrected["corrected_y"],
        corrected_z=corrected["corrected_z"],
        confidence_score=corrected["confidence_score"],
        timestamp=raw_state.timestamp
    )

    db.add(row)
    db.commit()
    db.refresh(row)

    return row