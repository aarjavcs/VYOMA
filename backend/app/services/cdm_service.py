def generate_cdm_packet(event, probability, maneuver):
    return {
        "collision_event_id": event.id,
        "probability_id": probability.id,
        "object_a_id": event.object_a_id,
        "object_b_id": event.object_b_id,
        "miss_distance_km": event.closest_distance_km,
        "collision_probability": probability.probability,
        "delta_v_x": maneuver["delta_v_x"],
        "delta_v_y": maneuver["delta_v_y"],
        "delta_v_z": maneuver["delta_v_z"],
        "estimated_fuel_cost": maneuver["estimated_fuel_cost"],
        "severity": event.severity,
        "tca": event.tca
    }