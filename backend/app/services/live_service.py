import asyncio
from datetime import datetime, timedelta, timezone

import httpx

OPENF1_BASE = "https://api.openf1.org/v1"
# 15-second dynamic poll + static data cached for 60s keeps us under
# OpenF1's 30 req/min rate limit (~24 req/min at steady state).
POLL_INTERVAL = 15.0
STATIC_REFRESH_INTERVAL = 60.0


class LiveTimingService:
    def __init__(self):
        self.state: dict = {
            "session": None,
            "drivers": [],
            "intervals": [],
            "laps": [],
            "stints": [],
            "pit": [],
            "weather": [],
            "raceControl": [],
        }
        self._subscribers: set = set()
        self._task: asyncio.Task | None = None
        self._last_static_fetch: float = 0.0
        self._cached_session: dict | None = None
        self._cached_drivers: list = []

    async def start(self):
        self._task = asyncio.create_task(self._poll_loop())

    async def _poll_loop(self):
        while True:
            try:
                await self._fetch_state()
                await self._broadcast()
            except Exception as exc:
                print(f"[live] poll error: {exc}")
            await asyncio.sleep(POLL_INTERVAL)

    async def _fetch_state(self):
        now = asyncio.get_event_loop().time()
        refresh_static = (now - self._last_static_fetch) >= STATIC_REFRESH_INTERVAL

        async with httpx.AsyncClient(timeout=8.0) as client:
            # --- session + drivers: only re-fetch every 60s ---
            if refresh_static or self._cached_session is None:
                sess_r = await client.get(f"{OPENF1_BASE}/sessions?session_key=latest")
                sess_r.raise_for_status()
                sessions = sess_r.json()
                if not sessions:
                    return
                self._cached_session = sessions[-1]

                drv_r = await client.get(
                    f"{OPENF1_BASE}/drivers?session_key={self._cached_session['session_key']}"
                )
                self._cached_drivers = _safe_json(drv_r)
                self._last_static_fetch = now

            session = self._cached_session
            if session is None:
                return
            key = session["session_key"]

            # --- dynamic data: sequential requests to avoid burst rate-limiting ---
            # OpenF1 allows 30 req/min per IP; 6 parallel requests at once
            # can trigger burst protection even within that average. Sequential
            # requests take ~3s total but stay well clear of any burst limit.
            is_live = _session_is_live(session)
            if is_live:
                cutoff = (datetime.now(timezone.utc) - timedelta(minutes=5)).strftime(
                    "%Y-%m-%dT%H:%M:%S"
                )
                laps_url = f"{OPENF1_BASE}/laps?session_key={key}&date_start>={cutoff}"
            else:
                laps_url = f"{OPENF1_BASE}/laps?session_key={key}"

            async def get(url: str) -> list:
                try:
                    r = await client.get(url)
                    return _safe_json(r)
                except Exception:
                    return []

            intervals = await get(f"{OPENF1_BASE}/intervals?session_key={key}")
            laps = await get(laps_url)
            stints = await get(f"{OPENF1_BASE}/stints?session_key={key}")
            pit = await get(f"{OPENF1_BASE}/pit?session_key={key}")
            weather = await get(f"{OPENF1_BASE}/weather?session_key={key}")
            race_control = await get(f"{OPENF1_BASE}/race_control?session_key={key}")

            self.state = {
                "session": session,
                "drivers": self._cached_drivers,
                "intervals": intervals,
                "laps": laps,
                "stints": stints,
                "pit": pit,
                "weather": weather,
                "raceControl": race_control,
            }

    async def _broadcast(self):
        dead: set = set()
        for ws in list(self._subscribers):
            try:
                await ws.send_json(self.state)
            except Exception:
                dead.add(ws)
        self._subscribers -= dead

    def subscribe(self, ws) -> None:
        self._subscribers.add(ws)

    def unsubscribe(self, ws) -> None:
        self._subscribers.discard(ws)

    def get_state(self) -> dict:
        return self.state


def _safe_json(r: object) -> list:
    if isinstance(r, Exception):
        return []
    try:
        data = r.json()  # type: ignore[union-attr]
        return data if isinstance(data, list) else []
    except Exception:
        return []


def _session_is_live(session: dict) -> bool:
    now = datetime.now(timezone.utc)
    try:
        start = datetime.fromisoformat(session["date_start"])
        if start.tzinfo is None:
            start = start.replace(tzinfo=timezone.utc)
        if now < start:
            return False
        date_end = session.get("date_end")
        if date_end:
            end = datetime.fromisoformat(date_end)
            if end.tzinfo is None:
                end = end.replace(tzinfo=timezone.utc)
            return now <= end
        return True
    except Exception:
        return False


live_service = LiveTimingService()
