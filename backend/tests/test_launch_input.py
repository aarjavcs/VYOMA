"""Tests for launch input validation."""
import pytest
from app.utils.validators import validate_altitude, validate_latitude, validate_longitude


def test_validate_altitude_valid():
    assert validate_altitude(500) is True
    assert validate_altitude(100) is True
    assert validate_altitude(50000) is True


def test_validate_altitude_invalid():
    assert validate_altitude(50) is False
    assert validate_altitude(60000) is False
    assert validate_altitude(-100) is False


def test_validate_latitude_valid():
    assert validate_latitude(28.6) is True
    assert validate_latitude(-90) is True
    assert validate_latitude(90) is True


def test_validate_latitude_invalid():
    assert validate_latitude(91) is False
    assert validate_latitude(-91) is False


def test_validate_longitude_valid():
    assert validate_longitude(77.2) is True
    assert validate_longitude(-180) is True
    assert validate_longitude(180) is True


def test_validate_longitude_invalid():
    assert validate_longitude(181) is False
    assert validate_longitude(-181) is False
