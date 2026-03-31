from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    APP_NAME: str = "Vyoma Space SSA"
    APP_VERSION: str = "2.0.0"

    DATABASE_URL: str = "postgresql://dushyant@localhost:5432/space_ssa"

    TLE_SOURCE_URL: str = "https://celestrak.org/NORAD/elements/gp.php?GROUP=active&FORMAT=tle"

    JWT_SECRET_KEY: str = "vyoma_orbital_secret_key_change_in_production"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_HOURS: int = 24

    CORS_ORIGINS: str = "http://localhost:3000,http://localhost:5173"

    class Config:
        env_file = ".env"


@lru_cache
def get_settings():
    return Settings()