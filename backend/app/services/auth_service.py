from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.user import User
from app.models.organization import Organization
from app.core.security import hash_password, verify_password
from app.core.jwt_handler import create_access_token
from app.schemas.auth import SignupRequest, LoginRequest


def signup_user(db: Session, payload: SignupRequest):
    existing = db.query(User).filter(User.email == payload.email).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="User with this email already exists",
        )

    org = None
    org_name = payload.org_name or f"{payload.email.split('@')[0]}-org"
    slug = org_name.lower().replace(" ", "-")

    existing_org = db.query(Organization).filter(Organization.slug == slug).first()
    if existing_org:
        org = existing_org
    else:
        org = Organization(name=org_name, slug=slug)
        db.add(org)
        db.flush()

    user = User(
        email=payload.email,
        password_hash=hash_password(payload.password),
        name=payload.name or payload.email.split("@")[0],
        role="user",
        org_id=org.id,
    )

    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id, org.id, user.role)

    return {
        "access_token": token,
        "token_type": "bearer",
        "user_id": user.id,
        "email": user.email,
        "name": user.name,
        "org_id": org.id,
        "org_name": org.name,
        "role": user.role,
    }


def login_user(db: Session, payload: LoginRequest):
    user = db.query(User).filter(User.email == payload.email).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials",
        )

    if not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials",
        )

    org = db.query(Organization).filter(Organization.id == user.org_id).first()

    token = create_access_token(user.id, user.org_id, user.role)

    return {
        "access_token": token,
        "token_type": "bearer",
        "user_id": user.id,
        "email": user.email,
        "name": user.name,
        "org_id": user.org_id,
        "org_name": org.name if org else None,
        "role": user.role,
    }


def get_user_profile(db: Session, user_id: int):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )

    org = db.query(Organization).filter(Organization.id == user.org_id).first()

    return {
        "id": user.id,
        "email": user.email,
        "name": user.name,
        "role": user.role,
        "org_id": user.org_id,
        "org_name": org.name if org else None,
        "is_active": user.is_active,
    }