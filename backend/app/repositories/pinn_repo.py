from app.models.unknown_debris_prediction import UnknownDebrisPrediction


def save_unknown_prediction(db, x, y, z, result):
    row = UnknownDebrisPrediction(
        x=x,
        y=y,
        z=z,
        predicted_x=result["predicted_x"],
        predicted_y=result["predicted_y"],
        predicted_z=result["predicted_z"],
        uncertainty_radius_km=result["uncertainty_radius_km"],
        confidence_score=result["confidence_score"]
    )

    db.add(row)
    db.commit()
    db.refresh(row)

    return row