from pydantic import BaseModel, EmailStr
from typing import Optional


class SignupRequest(BaseModel):
    email: str
    password: str
    name: Optional[str] = None
    org_name: Optional[str] = None


class LoginRequest(BaseModel):
    email: str
    password: str


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user_id: int
    email: str
    name: Optional[str] = None
    org_id: Optional[int] = None
    org_name: Optional[str] = None
    role: str = "user"


class UserProfile(BaseModel):
    id: int
    email: str
    name: Optional[str] = None
    role: str
    org_id: Optional[int] = None
    org_name: Optional[str] = None
    is_active: bool = True
