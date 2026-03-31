"""
Monte Carlo Collision Probability Service
Bug #16 fix: Added optional seed parameter for reproducibility.
"""
import random


def monte_carlo_probability(closest_distance_km, samples=5000, seed=None):
    collision_radius_km = 5
    hits = 0

    rng = random.Random(seed)

    for _ in range(samples):
        uncertainty_noise = rng.gauss(0, 3)
        simulated_distance = abs(closest_distance_km + uncertainty_noise)

        if simulated_distance <= collision_radius_km:
            hits += 1

    probability = hits / samples

    margin = 1.96 * ((probability * (1 - probability)) / samples) ** 0.5
    confidence_low = max(probability - margin, 0)
    confidence_high = min(probability + margin, 1)

    return {
        "probability": probability,
        "confidence_low": confidence_low,
        "confidence_high": confidence_high,
        "samples": samples,
    }