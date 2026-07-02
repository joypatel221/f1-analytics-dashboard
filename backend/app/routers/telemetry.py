from fastapi import APIRouter, HTTPException, Query

from app.services import fastf1_client

router = APIRouter(prefix="/api/seasons/{year}/races/{round_number}", tags=["telemetry"])


def _require_telemetry_support(year: int):
    if not fastf1_client.supports_telemetry(year):
        raise HTTPException(
            status_code=400,
            detail=f"Lap/telemetry data is only available from {fastf1_client.TELEMETRY_START_YEAR} onward.",
        )


@router.get("/laps")
def laps(year: int, round_number: int, session: str = "R"):
    _require_telemetry_support(year)
    return fastf1_client.get_laps(year, round_number, session)


@router.get("/strategy")
def strategy(year: int, round_number: int, session: str = "R"):
    _require_telemetry_support(year)
    return fastf1_client.get_strategy(year, round_number, session)


@router.get("/telemetry")
def telemetry(
    year: int,
    round_number: int,
    drivers: str = Query(...),
    lap: str = "fastest",
    session: str = "R",
):
    _require_telemetry_support(year)
    driver_codes = [d.strip().upper() for d in drivers.split(",") if d.strip()]
    if not driver_codes:
        raise HTTPException(status_code=400, detail="At least one driver code is required.")
    return fastf1_client.get_telemetry(year, round_number, driver_codes, lap, session)
