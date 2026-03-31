"""Rocket status update & Organization management routes."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional

from app.core.database import get_db
from app.core.auth_middleware import get_current_user, require_admin
from app.models.object import Rocket
from app.models.organization import Organization
from app.models.user import User

router = APIRouter(tags=["Management"])


# ── Rocket Status Update ─────────────────────────────────────────────────

class RocketStatusUpdate(BaseModel):
    status: Optional[str] = None
    orbit_altitude_km: Optional[float] = None
    target_altitude_km: Optional[float] = None
    launch_readiness: Optional[float] = None


@router.patch("/fleet/{rocket_id}/status")
def update_rocket_status(
    rocket_id: str,
    payload: RocketStatusUpdate,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rocket = db.query(Rocket).filter(
        Rocket.rocket_id == rocket_id,
        Rocket.org_id == current_user["org_id"],
    ).first()
    if not rocket:
        raise HTTPException(status_code=404, detail="Rocket not found")

    if payload.status is not None:
        rocket.status = payload.status
    if payload.orbit_altitude_km is not None:
        rocket.orbit_altitude_km = payload.orbit_altitude_km
    if payload.target_altitude_km is not None:
        rocket.target_altitude_km = payload.target_altitude_km
    if payload.launch_readiness is not None:
        rocket.launch_readiness = payload.launch_readiness

    db.commit()
    db.refresh(rocket)
    return {"rocket_id": rocket.rocket_id, "status": rocket.status, "message": "Updated"}


# ── Organization Management ──────────────────────────────────────────────

class OrgUpdate(BaseModel):
    name: Optional[str] = None


@router.get("/org")
def get_org(current_user: dict = Depends(get_current_user), db: Session = Depends(get_db)):
    org = db.query(Organization).filter(Organization.id == current_user["org_id"]).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")

    members = db.query(User).filter(User.org_id == org.id).all()
    return {
        "id": org.id,
        "name": org.name,
        "slug": org.slug,
        "members": [
            {"id": m.id, "email": m.email, "name": m.name, "role": m.role}
            for m in members
        ],
    }


@router.patch("/org")
def update_org(
    payload: OrgUpdate,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    org = db.query(Organization).filter(Organization.id == current_user["org_id"]).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")

    if payload.name:
        org.name = payload.name
        org.slug = payload.name.lower().replace(" ", "-")

    db.commit()
    db.refresh(org)
    return {"id": org.id, "name": org.name, "slug": org.slug}


# ── User Role Upgrade (admin only) ───────────────────────────────────────

class RoleUpdate(BaseModel):
    role: str  # "user" or "admin"


@router.patch("/admin/users/{user_id}/role")
def update_user_role(
    user_id: int,
    payload: RoleUpdate,
    current_user: dict = Depends(require_admin),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if payload.role not in ("user", "admin"):
        raise HTTPException(status_code=400, detail="Role must be 'user' or 'admin'")

    user.role = payload.role
    db.commit()
    return {"user_id": user.id, "email": user.email, "role": user.role}
