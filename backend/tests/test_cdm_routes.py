"""Tests for CDM routes."""
import pytest
from app.services.cdm_service import generate_cdm_packet
from app.services.alert_service import escalate_alert, get_action


def test_escalate_alert_critical():
    result = escalate_alert(miss_distance_km=0.5)
    assert result["severity"] == "CRITICAL"
    assert result["action"] == "Immediate avoidance burn"


def test_escalate_alert_high():
    result = escalate_alert(miss_distance_km=3.0)
    assert result["severity"] == "HIGH"


def test_escalate_alert_medium():
    result = escalate_alert(miss_distance_km=10.0)
    assert result["severity"] == "MEDIUM"


def test_escalate_alert_low():
    result = escalate_alert(miss_distance_km=50.0)
    assert result["severity"] == "LOW"


def test_get_action_unknown_severity():
    result = get_action("UNKNOWN_LEVEL")
    assert result == "Monitor only"


def test_get_action_valid():
    assert get_action("CRITICAL") == "Immediate avoidance burn"
    assert get_action("HIGH") == "Prepare maneuver"
    assert get_action("MEDIUM") == "Notify operators"
    assert get_action("LOW") == "Monitor only"
