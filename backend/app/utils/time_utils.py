"""Timestamp conversion helpers."""
from datetime import datetime, timezone, timedelta


def utc_now():
    return datetime.now(timezone.utc)


def to_iso(dt: datetime) -> str:
    if dt is None:
        return None
    return dt.isoformat()


def from_iso(iso_string: str) -> datetime:
    return datetime.fromisoformat(iso_string)


def epoch_to_datetime(epoch_seconds: float) -> datetime:
    return datetime.fromtimestamp(epoch_seconds, tz=timezone.utc)


def datetime_to_epoch(dt: datetime) -> float:
    return dt.timestamp()


def minutes_from_now(minutes: int) -> datetime:
    return utc_now() + timedelta(minutes=minutes)


def hours_from_now(hours: int) -> datetime:
    return utc_now() + timedelta(hours=hours)
