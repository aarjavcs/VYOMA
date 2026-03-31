import sys
import os
import random
import datetime

# Add app to path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from app.core.database import SessionLocal, engine

from app.models.organization import Organization
from app.models.user import User
from app.models.object import Rocket
from app.models.mission import Mission
from app.models.telemetry import RocketTelemetry
from app.models.collision_probability import CollisionProbability
from app.models.collision_event import CollisionEvent
from app.models.cdm_message import CDMMessage

# Ensure DB connects and generates
db = SessionLocal()

def generate():
    print("Seeding Mentis data...")

    # 1. Organization Mentis
    org = db.query(Organization).filter(Organization.name == "Mentis").first()
    if not org:
        org = Organization(name="Mentis", slug="mentis")
        db.add(org)
        db.commit()
        db.refresh(org)
        print("[OK] Created Org: Mentis")
    else:
        print("[OK] Org: Mentis already exists.")

    # 2. Users (Admin = ziet, User = Dushyant)
    ziet = db.query(User).filter(User.email == "ziet@mentis.com").first()
    if not ziet:
        ziet = User(email="ziet@mentis.com", password_hash="$2b$12$hau6DEm6tfoBdD30Z2Z3cuNRWEAUuOQjpGOMyeV38xkRvd5QpsMuS",
                    name="ziet", role="admin", is_active=True, org_id=org.id)
        db.add(ziet)
        print("[OK] Created Admin: ziet@mentis.com")
    
    dushyant = db.query(User).filter(User.email == "dushyant@mentis.com").first()
    if not dushyant:
        dushyant = User(email="dushyant@mentis.com", password_hash="$2b$12$hau6DEm6tfoBdD30Z2Z3cuNRWEAUuOQjpGOMyeV38xkRvd5QpsMuS",
                        name="Dushyant", role="user", is_active=True, org_id=org.id)
        db.add(dushyant)
        print("[OK] Created User: dushyant@mentis.com")

    db.commit()

    # 3. Create 18 rockets: 8 collision candidates, 10 normal
    print("Creating 18 Mentis Rockets...")
    rockets = []
    for i in range(1, 19):
        idx = i
        rid = f"Mentis-Rocket-{idx}"
        r = db.query(Rocket).filter(Rocket.rocket_id == rid).first()
        status = "ACTIVE" if idx <= 15 else "IDLE"
        if not r:
            r = Rocket(
                rocket_id=rid, 
                name=rid, 
                org_id=org.id, 
                status=status,
                orbit_altitude_km=550.0 + random.uniform(-10, 10),
                target_altitude_km=550.0,
                launch_readiness=random.uniform(0.7, 1.0)
            )
            db.add(r)
            db.commit()
            db.refresh(r)
        rockets.append(r)

        # 1. Physics/Risk Parameters
        is_high_risk = idx <= 8
        if is_high_risk:
            fuel = random.uniform(10.0, 35.0)
            prob = random.uniform(0.75, 0.99)
            severity = "CRITICAL" if prob > 0.9 else "HIGH"
        else:
            fuel = random.uniform(60.0, 100.0)
            prob = random.uniform(0.00001, 0.05)
            severity = "LOW"

        # 2. Create Telemetry Snapshot
        tm = RocketTelemetry(
            rocket_id=r.rocket_id,
            org_id=org.id,
            user_id=dushyant.id,
            altitude_km=r.orbit_altitude_km,
            velocity_kms=7.66 + random.uniform(-0.1, 0.1),
            fuel_remaining=fuel,
            failure_probability=prob,
            route_deviation_km=random.uniform(2, 10) if is_high_risk else random.uniform(0, 1)
        )
        db.add(tm)
        db.commit()

        # 3. Create Collision Event
        threat_id_int = 90000 + idx
        tca_time = datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(minutes=random.randint(15, 120))
        
        ce = CollisionEvent(
            object_a_id=r.id,
            object_b_id=threat_id_int,
            closest_distance_km=random.uniform(0.05, 5.0) if is_high_risk else random.uniform(50.0, 200.0),
            tca=tca_time,
            severity=severity
        )
        db.add(ce)
        db.commit()
        db.refresh(ce)

        # 4. Create Collision Probability linked to Event
        cp = CollisionProbability(
            collision_event_id=ce.id,
            probability=prob,
            confidence_low=max(0, prob - 0.05),
            confidence_high=min(1.0, prob + 0.05),
            samples=5000
        )
        db.add(cp)
        db.commit()
        db.refresh(cp)
        
        # 5. If collision risk is high, inject a CDM Message
        if is_high_risk:
            cdm = CDMMessage(
                collision_event_id=ce.id,
                probability_id=cp.id,
                object_a_id=r.id,
                object_b_id=threat_id_int,
                miss_distance_km=ce.closest_distance_km,
                collision_probability=prob,
                severity=severity,
                tca=tca_time,
                estimated_fuel_cost=random.uniform(0.5, 3.5)
            )
            db.add(cdm)
            
    db.commit()

    # 5. Create 11 missions
    print("Creating 11 active orbital missions (6 dangerous, 5 nominal)...")
    collision_chosen = [r.rocket_id for r in rockets if int(r.rocket_id.split("-")[-1]) <= 8][:6]
    normal_chosen = [r.rocket_id for r in rockets if int(r.rocket_id.split("-")[-1]) > 8][:5]

    for rid in collision_chosen + normal_chosen:
        m = db.query(Mission).filter(Mission.mission_name == f"{rid}-Mission-Alpha").first()
        if not m:
            m = Mission(
                mission_name=f"{rid}-Mission-Alpha",
                rocket_id=rid,
                org_id=org.id,
                status="ACTIVE",
                target_altitude_km=550.0,
                success_score=0.25 if rid in collision_chosen else 0.98
            )
            db.add(m)
    db.commit()
    print("[OK] All 11 missions registered to fleet")
    print("---")
    print("Database successfully populated! All requested entities created.")
    print("Log in using credentials: ")
    print("Admin -> ziet@mentis.com | password123")
    print("User  -> dushyant@mentis.com | password123")

if __name__ == "__main__":
    generate()
