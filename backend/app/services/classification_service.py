def classify_object(name: str) -> str:
    name = name.lower()

    if "deb" in name or "fragment" in name:
        return "DEBRIS"

    if "r/b" in name or "rocket" in name or "stage" in name:
        return "ROCKET_BODY"

    if any(x in name for x in ["starlink", "sat", "payload", "iss", "gps"]):
        return "PAYLOAD"

    return "UNKNOWN"