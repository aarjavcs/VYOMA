"""TLE and CDM parsing utilities."""


def parse_tle_lines(raw_text: str) -> list:
    lines = raw_text.strip().split("\n")
    triples = []
    for i in range(0, len(lines), 3):
        if i + 2 < len(lines):
            triples.append({
                "object_name": lines[i].strip(),
                "line1": lines[i + 1].strip(),
                "line2": lines[i + 2].strip(),
            })
    return triples


def parse_cdm_fields(cdm_text: str) -> dict:
    fields = {}
    for line in cdm_text.strip().split("\n"):
        if "=" in line:
            key, value = line.split("=", 1)
            fields[key.strip()] = value.strip()
    return fields


def extract_norad_id(line1: str) -> str:
    try:
        return line1[2:7].strip()
    except (IndexError, TypeError):
        return "UNKNOWN"


def extract_epoch_year_day(line1: str) -> tuple:
    try:
        year = int(line1[18:20])
        day = float(line1[20:32])
        full_year = 2000 + year if year < 57 else 1900 + year
        return full_year, day
    except (IndexError, ValueError):
        return None, None
