import math
import os

import fastf1
import pandas as pd
from cachetools import TTLCache
from fastf1.ergast import Ergast

CACHE_DIR = os.path.join(os.path.dirname(__file__), "..", "..", "cache")
os.makedirs(CACHE_DIR, exist_ok=True)
fastf1.Cache.enable_cache(CACHE_DIR)

TELEMETRY_START_YEAR = 2018

_ergast = Ergast()

_session_cache: TTLCache = TTLCache(maxsize=32, ttl=60 * 60)

# Map frontend session keys → FastF1 session identifiers
SESSION_MAP: dict[str, str] = {
    "R":   "R",
    "Q":   "Q",
    "FP1": "FP1",
    "FP2": "FP2",
    "FP3": "FP3",
    "S":   "S",
    "SQ":  "SQ",
}

SESSION_LABELS: dict[str, str] = {
    "R":   "Race",
    "Q":   "Qualifying",
    "FP1": "Practice 1",
    "FP2": "Practice 2",
    "FP3": "Practice 3",
    "S":   "Sprint",
    "SQ":  "Sprint Qualifying",
}

# Map FastF1 session name strings → frontend keys (covers all known variants)
SESSION_NAME_TO_KEY: dict[str, str] = {
    "Practice 1":        "FP1",
    "Practice 2":        "FP2",
    "Practice 3":        "FP3",
    "Qualifying":        "Q",
    "Sprint Qualifying": "SQ",  # 2022-2023 and 2026 naming
    "Sprint Shootout":   "SQ",  # 2024-2025 naming
    "Sprint":            "S",
    "Race":              "R",
}


def supports_telemetry(year: int) -> bool:
    return year >= TELEMETRY_START_YEAR


def _clean(value):
    if isinstance(value, pd.Timedelta):
        return value.total_seconds() if pd.notna(value) else None
    if isinstance(value, pd.Timestamp):
        return value.isoformat() if pd.notna(value) else None
    if isinstance(value, float) and math.isnan(value):
        return None
    if isinstance(value, (list, tuple)):
        return [_clean(v) for v in value]
    try:
        if pd.isna(value):
            return None
    except (TypeError, ValueError):
        pass
    return value


def df_to_records(df: pd.DataFrame) -> list[dict]:
    return [{k: _clean(v) for k, v in row.items()} for row in df.to_dict(orient="records")]


def _detect_event_sessions(row) -> list[dict]:
    """Read Session1-Session5 columns from the FastF1 schedule row and
    return ordered session descriptors, skipping any unrecognised names."""
    sessions = []
    for i in range(1, 6):
        name = row.get(f"Session{i}", None)
        if not name or (not isinstance(name, str)) or not name.strip():
            continue
        key = SESSION_NAME_TO_KEY.get(name.strip())
        if key:
            sessions.append({"key": key, "label": SESSION_LABELS[key]})
    return sessions


def get_schedule(year: int) -> list[dict]:
    schedule = fastf1.get_event_schedule(year, include_testing=False)
    out = []
    for _, row in schedule.iterrows():
        fmt = str(row.get("EventFormat", "conventional")).lower()
        sessions = _detect_event_sessions(row)
        out.append({
            "round": int(row["RoundNumber"]),
            "name": row["EventName"],
            "country": row["Country"],
            "location": row["Location"],
            "date": _clean(row["EventDate"]),
            "format": fmt,
            "sessions": sessions,
        })
    return out


def get_driver_standings(year: int) -> list[dict]:
    response = _ergast.get_driver_standings(season=year)
    if not response.content:
        return []
    df = response.content[0]
    out = []
    for _, row in df.iterrows():
        out.append({
            "position": int(row["position"]),
            "points": float(row["points"]),
            "wins": int(row["wins"]),
            "driverCode": row.get("driverCode"),
            "driverId": row.get("driverId"),
            "givenName": row.get("givenName"),
            "familyName": row.get("familyName"),
            "constructorNames": list(row.get("constructorNames") or []),
        })
    return out


def get_constructor_standings(year: int) -> list[dict]:
    response = _ergast.get_constructor_standings(season=year)
    if not response.content:
        return []
    df = response.content[0]
    out = []
    for _, row in df.iterrows():
        out.append({
            "position": int(row["position"]),
            "points": float(row["points"]),
            "wins": int(row["wins"]),
            "constructorId": row.get("constructorId"),
            "constructorName": row.get("constructorName"),
        })
    return out


def _get_session(year: int, round_number: int, session_type: str):
    key = (year, round_number, session_type)
    if key in _session_cache:
        return _session_cache[key]
    session = fastf1.get_session(year, round_number, session_type)
    session.load()
    _session_cache[key] = session
    return session


def _get_session_by_key(year: int, round_number: int, session_key: str):
    ff1_id = SESSION_MAP.get(session_key.upper(), "R")
    return _get_session(year, round_number, ff1_id)


# ─── Results ─────────────────────────────────────────────────────────────────

def get_results(year: int, round_number: int, session_key: str = "R") -> list[dict]:
    sk = session_key.upper()
    if sk in ("Q", "SQ"):
        return _get_qualifying_results(year, round_number, sk)
    if sk.startswith("FP"):
        return _get_practice_results(year, round_number, sk)
    # R, S
    return _get_race_results(year, round_number, sk)


def _get_race_results(year: int, round_number: int, session_key: str) -> list[dict]:
    session = _get_session_by_key(year, round_number, session_key)
    results = session.results
    out = []
    for _, row in results.iterrows():
        out.append({
            "sessionType": "race",
            "position": _clean(row["Position"]),
            "classifiedPosition": row.get("ClassifiedPosition"),
            "gridPosition": _clean(row["GridPosition"]),
            "driverCode": row["Abbreviation"],
            "fullName": row["FullName"],
            "team": row["TeamName"],
            "teamColor": row.get("TeamColor"),
            "status": row["Status"],
            "points": _clean(row["Points"]),
            "laps": _clean(row["Laps"]),
        })
    return out


def _get_qualifying_results(year: int, round_number: int, session_key: str) -> list[dict]:
    session = _get_session_by_key(year, round_number, session_key)
    results = session.results
    cols = set(results.columns)
    # FastF1 uses Q1/Q2/Q3 for Qualifying; SQ1/SQ2/SQ3 may appear for Sprint Qualifying
    def q_col(std: str, alt: str):
        if std in cols:
            return std
        if alt in cols:
            return alt
        return None

    q1_col = q_col("Q1", "SQ1")
    q2_col = q_col("Q2", "SQ2")
    q3_col = q_col("Q3", "SQ3")

    out = []
    for _, row in results.iterrows():
        out.append({
            "sessionType": "qualifying",
            "position": _clean(row["Position"]),
            "classifiedPosition": row.get("ClassifiedPosition"),
            "driverCode": row["Abbreviation"],
            "fullName": row["FullName"],
            "team": row["TeamName"],
            "teamColor": row.get("TeamColor"),
            "q1": _clean(row[q1_col]) if q1_col else None,
            "q2": _clean(row[q2_col]) if q2_col else None,
            "q3": _clean(row[q3_col]) if q3_col else None,
        })
    return out


def _get_practice_results(year: int, round_number: int, session_key: str) -> list[dict]:
    session = _get_session_by_key(year, round_number, session_key)
    laps = session.laps
    results_df = session.results

    # Build a driver-info lookup from results
    driver_info: dict[str, dict] = {}
    for _, row in results_df.iterrows():
        driver_info[row["Abbreviation"]] = {
            "fullName": row["FullName"],
            "team": row["TeamName"],
            "teamColor": row.get("TeamColor"),
        }

    best: list[dict] = []
    for driver in laps["Driver"].unique():
        dl = laps.pick_drivers(driver)
        dl_valid = dl[dl["IsAccurate"] == True]  # noqa: E712
        if dl_valid.empty:
            dl_valid = dl
        try:
            fastest = dl_valid.pick_fastest()
        except Exception:
            continue
        if fastest is None:
            continue
        lap_time = fastest["LapTime"]
        if pd.isna(lap_time):
            continue
        info = driver_info.get(driver, {})
        best.append({
            "sessionType": "practice",
            "driverCode": driver,
            "fullName": info.get("fullName", driver),
            "team": info.get("team", ""),
            "teamColor": info.get("teamColor"),
            "bestLapTime": lap_time.total_seconds(),
            "lapNumber": int(fastest["LapNumber"]) if pd.notna(fastest["LapNumber"]) else None,
            "compound": fastest.get("Compound") if pd.notna(fastest.get("Compound", None)) else None,
        })

    best.sort(key=lambda x: x["bestLapTime"])
    for i, r in enumerate(best):
        r["position"] = i + 1
        leader = best[0]["bestLapTime"]
        r["gapToLeader"] = round(r["bestLapTime"] - leader, 3) if i > 0 else 0.0
    return best


# ─── Laps / Strategy / Telemetry ─────────────────────────────────────────────

def get_laps(year: int, round_number: int, session_key: str = "R") -> list[dict]:
    session = _get_session_by_key(year, round_number, session_key)
    laps = session.laps
    out = []
    for _, row in laps.iterrows():
        lap_time = row["LapTime"]
        out.append({
            "driver": row["Driver"],
            "lapNumber": _clean(row["LapNumber"]),
            "lapTimeSeconds": lap_time.total_seconds() if pd.notna(lap_time) else None,
            "stint": _clean(row["Stint"]),
            "compound": row.get("Compound"),
            "tyreLife": _clean(row["TyreLife"]),
            "isAccurate": bool(row["IsAccurate"]) if pd.notna(row["IsAccurate"]) else False,
        })
    return out


def get_strategy(year: int, round_number: int, session_key: str = "R") -> list[dict]:
    session = _get_session_by_key(year, round_number, session_key)
    laps = session.laps
    out = []
    for driver in laps["Driver"].unique():
        driver_laps = laps.pick_drivers(driver)
        for stint_number in sorted(driver_laps["Stint"].dropna().unique()):
            stint_laps = driver_laps[driver_laps["Stint"] == stint_number]
            if stint_laps.empty:
                continue
            out.append({
                "driver": driver,
                "stint": int(stint_number),
                "compound": stint_laps["Compound"].iloc[0],
                "startLap": int(stint_laps["LapNumber"].min()),
                "endLap": int(stint_laps["LapNumber"].max()),
                "lapCount": int(len(stint_laps)),
            })
    return out


def get_telemetry(
    year: int,
    round_number: int,
    driver_codes: list[str],
    lap: str = "fastest",
    session_key: str = "R",
) -> dict:
    session = _get_session_by_key(year, round_number, session_key)
    result = {}
    for code in driver_codes:
        driver_laps = session.laps.pick_drivers(code)
        if driver_laps.empty:
            result[code] = []
            continue
        target_lap = (
            driver_laps.pick_fastest()
            if lap == "fastest"
            else driver_laps[driver_laps["LapNumber"] == int(lap)].iloc[0]
        )
        tel = target_lap.get_telemetry()
        has_gear = "nGear" in tel.columns
        has_rpm = "RPM" in tel.columns
        has_drs = "DRS" in tel.columns
        result[code] = [
            {
                "distance": _clean(row["Distance"]),
                "speed": _clean(row["Speed"]),
                "throttle": _clean(row["Throttle"]),
                "brake": bool(row["Brake"]),
                "gear": int(row["nGear"]) if has_gear and pd.notna(row["nGear"]) else None,
                "rpm": _clean(row["RPM"]) if has_rpm else None,
                "drs": int(row["DRS"]) if has_drs and pd.notna(row["DRS"]) else 0,
            }
            for _, row in tel.iterrows()
        ]
    return result
