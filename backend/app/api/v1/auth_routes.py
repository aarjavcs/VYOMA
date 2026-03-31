from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.auth_middleware import get_current_user
from app.schemas.auth import SignupRequest, LoginRequest, AuthResponse, UserProfile
from app.services.auth_service import signup_user, login_user, get_user_profile

router = APIRouter(tags=["Authentication"])


@router.post("/auth/signup", response_model=AuthResponse)
def signup(payload: SignupRequest, db: Session = Depends(get_db)):
    return signup_user(db, payload)


@router.post("/auth/login", response_model=AuthResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    return login_user(db, payload)


@router.get("/auth/me", response_model=UserProfile)
def me(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return get_user_profile(db, current_user["user_id"])