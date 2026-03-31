"""Input validation helpers."""
import re


def validate_email(email: str) -> bool:
    pattern = r"^[\w\.-]+@[\w\.-]+\.\w+$"
    return bool(re.match(pattern, email))


def validate_rocket_id(rocket_id: str) -> bool:
    pattern = r"^[A-Z0-9\-]{3,20}$"
    return bool(re.match(pattern, rocket_id))


def validate_altitude(altitude_km: float) -> bool:
    return 100 <= altitude_km <= 50000


def validate_latitude(lat: float) -> bool:
    return -90 <= lat <= 90


def validate_longitude(lon: float) -> bool:
    return -180 <= lon <= 180


def validate_tle_line(line: str, line_number: int) -> bool:
    if not line or len(line) < 69:
        return False
    return line[0] == str(line_number)


def validate_password_strength(password: str) -> dict:
    issues = []
    if len(password) < 6:
        issues.append("Password must be at least 6 characters")
    if not any(c.isdigit() for c in password):
        issues.append("Password must contain at least one digit")
    return {"valid": len(issues) == 0, "issues": issues}
