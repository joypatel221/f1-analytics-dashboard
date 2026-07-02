from fastapi import APIRouter

from app.services import fastf1_client

router = APIRouter(prefix="/api/seasons/{year}", tags=["seasons"])


@router.get("/schedule")
def schedule(year: int):
    return fastf1_client.get_schedule(year)


@router.get("/standings/drivers")
def driver_standings(year: int):
    return fastf1_client.get_driver_standings(year)


@router.get("/standings/constructors")
def constructor_standings(year: int):
    return fastf1_client.get_constructor_standings(year)
