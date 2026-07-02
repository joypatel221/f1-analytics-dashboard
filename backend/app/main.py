from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routers import races, seasons, telemetry, live
from app.services.live_service import live_service


@asynccontextmanager
async def lifespan(app: FastAPI):
    await live_service.start()
    yield


app = FastAPI(title="F1 Analytics Dashboard API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(seasons.router)
app.include_router(races.router)
app.include_router(telemetry.router)
app.include_router(live.router)


@app.get("/api/health")
def health():
    return {"status": "ok"}
