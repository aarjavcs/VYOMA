"""Tests for TLE fetcher and parser."""
import pytest
from app.utils.parsers import parse_tle_lines, extract_norad_id, extract_epoch_year_day, validate_tle_line
from app.repositories.tle_repo import estimate_altitude_from_tle


SAMPLE_TLE_TEXT = """ISS (ZARYA)
1 25544U 98067A   24001.50000000  .00016717  00000-0  10270-3 0  9025
2 25544  51.6400 208.9163 0006703 301.0752  59.0189 15.49560532"""


def test_parse_tle_lines():
    result = parse_tle_lines(SAMPLE_TLE_TEXT)
    assert len(result) == 1
    assert result[0]["object_name"] == "ISS (ZARYA)"
    assert result[0]["line1"].startswith("1 ")
    assert result[0]["line2"].startswith("2 ")


def test_parse_tle_lines_empty():
    result = parse_tle_lines("")
    assert result == []


def test_extract_norad_id():
    line1 = "1 25544U 98067A   24001.50000000  .00016717  00000-0  10270-3 0  9025"
    assert extract_norad_id(line1) == "25544"


def test_extract_epoch_year_day():
    line1 = "1 25544U 98067A   24001.50000000  .00016717  00000-0  10270-3 0  9025"
    year, day = extract_epoch_year_day(line1)
    assert year == 2024
    assert day == pytest.approx(1.5, abs=0.01)


def test_validate_tle_line():
    line1 = "1 25544U 98067A   24001.50000000  .00016717  00000-0  10270-3 0  9025"
    assert validate_tle_line(line1, 1) is True
    assert validate_tle_line(line1, 2) is False
    assert validate_tle_line("", 1) is False


def test_estimate_altitude_from_tle():
    line2 = "2 25544  51.6400 208.9163 0006703 301.0752  59.0189 15.49560532"
    altitude = estimate_altitude_from_tle(line2)
    assert 350 < altitude < 450  # ISS is ~408 km


def test_estimate_altitude_invalid():
    altitude = estimate_altitude_from_tle("invalid line")
    assert altitude == 500.0  # fallback
