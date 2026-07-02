from fastapi import APIRouter

from app.services import fastf1_client

router = APIRouter(prefix="/api/seasons/{year}/races/{round_number}", tags=["races"])


@router.get("/results")
def results(year: int, round_number: int, session: str = "R"):
    return fastf1_client.get_results(year, round_number, session)
