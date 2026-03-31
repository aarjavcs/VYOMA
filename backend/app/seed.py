"""
Vyoma — Demo Seed Script
Populates the database with sample organizations, users, rockets, missions,
and telemetry data for hackathon demonstration.

Usage:
    cd backend
    python -m app.seed
"""
from datetime import datetime, timedelta, timezone
import random

from app.core.database import SessionLocal, Base, engine
from app.core.security import hash_password
from app.models.organization import Organization
from app.models.user import User
from app.models.object import Rocket
from app.models.mission import Mission
from app.models.telemetry import RocketTelemetry


def seed():
    Base.metadata.create_all(bind=engine)

    db = SessionLocal()

    try:
        # ── Check if already seeded ──────────────────────────────────────
        if db.query(Organization).first():
            print("Database already seeded. Skipping.")
            return

        # ── Organizations ────────────────────────────────────────────────
        orgs = [
            Organization(name="ISRO Space Ops", slug="isro-space-ops"),
            Organization(name="Vyoma Aerospace", slug="vyoma-aerospace"),
            Organization(name="StarFleet Labs", slug="starfleet-labs"),
        ]
        db.add_all(orgs)
        db.flush()

        print(f"✅ Created {len(orgs)} organizations")

        # ── Users ────────────────────────────────────────────────────────
        users = [
            User(
                email="admin@vyoma.space",
                password_hash=hash_password("admin123"),
                name="Vyoma Admin",
                role="admin",
                org_id=orgs[1].id,
            ),
            User(
                email="ops@isro.gov",
                password_hash=hash_password("isro123"),
                name="ISRO Operator",
                role="user",
                org_id=orgs[0].id,
            ),
            User(
                email="pilot@starfleet.io",
                password_hash=hash_password("star123"),
                name="Fleet Pilot",
                role="user",
                org_id=orgs[2].id,
            ),
        ]
        db.add_all(users)
        db.flush()

        print(f"✅ Created {len(users)} users")

        # ── Rockets ──────────────────────────────────────────────────────
        rocket_templates = [
            # ISRO
            ("PSLV-C58", "PSLV C58 XPoSat", orgs[0].id, "ACTIVE", 650, 700, 0.92),
            ("GSLV-MK3", "GSLV Mk III Chandrayaan", orgs[0].id, "ACTIVE", 380, 400, 0.88),
            ("SSLV-D3", "Small Sat Launch Vehicle", orgs[0].id, "IDLE", None, 550, 0.95),
            # Vyoma
            ("VYM-ALPHA", "Vyoma Alpha Orbiter", orgs[1].id, "ACTIVE", 520, 550, 0.90),
            ("VYM-BETA", "Vyoma Beta Surveyor", orgs[1].id, "ACTIVE", 710, 750, 0.85),
            ("VYM-GAMMA", "Vyoma Gamma Relay", orgs[1].id, "FAILED", 280, 500, 0.20),
            ("VYM-DELTA", "Vyoma Delta Explorer", orgs[1].id, "IDLE", None, 800, 1.0),
            # StarFleet
            ("SF-HAWK", "StarFleet Hawk", orgs[2].id, "ACTIVE", 450, 500, 0.91),
            ("SF-EAGLE", "StarFleet Eagle", orgs[2].id, "ACTIVE", 560, 600, 0.87),
            ("SF-FALCON", "StarFleet Falcon", orgs[2].id, "IDLE", None, 700, 0.96),
        ]

        rockets = []
        for rid, name, oid, st, alt, tgt, ready in rocket_templates:
            r = Rocket(
                rocket_id=rid,
                name=name,
                org_id=oid,
                status=st,
                orbit_altitude_km=alt,
                target_altitude_km=tgt,
                launch_readiness=ready,
            )
            rockets.append(r)

        db.add_all(rockets)
        db.flush()

        print(f"✅ Created {len(rockets)} rockets")

        # ── Missions ─────────────────────────────────────────────────────
        mission_data = [
            ("XPoSat Deployment", "PSLV-C58", orgs[0].id, "ACTIVE", 700, 0.78),
            ("Chandrayaan Orbit Insert", "GSLV-MK3", orgs[0].id, "SUCCESS", 400, 0.95),
            ("Alpha LEO Survey", "VYM-ALPHA", orgs[1].id, "ACTIVE", 550, 0.82),
            ("Beta Deep Scan", "VYM-BETA", orgs[1].id, "ACTIVE", 750, 0.71),
            ("Gamma Relay Failed", "VYM-GAMMA", orgs[1].id, "FAILED", 500, 0.12),
            ("Hawk Recon", "SF-HAWK", orgs[2].id, "ACTIVE", 500, 0.89),
            ("Eagle Mapping", "SF-EAGLE", orgs[2].id, "SUCCESS", 600, 0.93),
            ("Delta Planned", "VYM-DELTA", orgs[1].id, "PLANNED", 800, None),
            ("Falcon Deploy", "SF-FALCON", orgs[2].id, "PLANNED", 700, None),
            ("SSLV Test", "SSLV-D3", orgs[0].id, "PLANNED", 550, None),
        ]

        missions = []
        for mname, rid, oid, st, alt, score in mission_data:
            m = Mission(
                mission_name=mname,
                rocket_id=rid,
                org_id=oid,
                status=st,
                target_altitude_km=alt,
                success_score=score,
                launched_at=datetime.now(timezone.utc) - timedelta(hours=random.randint(1, 72)) if st in ("ACTIVE", "SUCCESS", "FAILED") else None,
                completed_at=datetime.now(timezone.utc) - timedelta(hours=random.randint(0, 24)) if st in ("SUCCESS", "FAILED") else None,
            )
            missions.append(m)

        db.add_all(missions)
        db.flush()

        print(f"✅ Created {len(missions)} missions")

        # ── Telemetry (50 readings per active rocket) ────────────────────
        active_rockets = [r for r in rockets if r.status == "ACTIVE"]
        total_telemetry = 0

        for rocket in active_rockets:
            org_user = db.query(User).filter(User.org_id == rocket.org_id).first()
            uid = org_user.id if org_user else 1

            altitude = rocket.orbit_altitude_km or 300
            velocity = 7.5
            fuel = 85.0
            deviation = 0.1

            for i in range(50):
                altitude += random.uniform(0.5, 3.0)
                velocity += random.uniform(-0.1, 0.15)
                fuel = max(0, fuel - random.uniform(0.3, 1.5))
                deviation = max(0, deviation + random.uniform(-0.2, 0.5))
                failure_prob = min(0.95, (deviation * 0.08) + ((100 - fuel) * 0.003))

                t = RocketTelemetry(
                    rocket_id=rocket.rocket_id,
                    user_id=uid,
                    org_id=rocket.org_id,
                    altitude_km=round(altitude, 2),
                    velocity_kms=round(velocity, 3),
                    fuel_remaining=round(fuel, 2),
                    route_deviation_km=round(deviation, 3),
                    failure_probability=round(failure_prob, 4),
                    created_at=datetime.now(timezone.utc) - timedelta(seconds=(50 - i) * 10),
                )
                db.add(t)
                total_telemetry += 1

        db.commit()
        print(f"✅ Created {total_telemetry} telemetry readings")
        print()
        print("🚀 Seed complete! Demo accounts:")
        print("   Admin:     admin@vyoma.space / admin123")
        print("   ISRO Ops:  ops@isro.gov / isro123")
        print("   StarFleet: pilot@starfleet.io / star123")

    except Exception as e:
        db.rollback()
        print(f"❌ Seed failed: {e}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    seed()
