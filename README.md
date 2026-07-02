# F1 Analytics Dashboard

A full-stack Formula 1 data platform for season analysis and live race timing. Built as a portfolio project targeting a data analyst role at an F1 team.

![Stack](https://img.shields.io/badge/Backend-FastAPI%20%2B%20FastF1-009688?style=flat-square)
![Stack](https://img.shields.io/badge/Frontend-React%20%2B%20TypeScript%20%2B%20Plotly-61DAFB?style=flat-square)
![Data](https://img.shields.io/badge/Data-OpenF1%20%2B%20Ergast-e8002d?style=flat-square)

---

## Features

### Season Analytics
- **Standings** — driver and constructor championship standings from 1950 to present, with points bars and podium colouring
- **Race calendar** — full season calendar with past/next/upcoming status indicators and auto-refresh every 30 minutes

### Race & Session Analysis
- **Session picker** — auto-detected from the FastF1 event schedule; sprint weekends automatically show Sprint Qualifying + Sprint instead of FP2/FP3
- **Qualifying results** — Q1 / Q2 / Q3 lap times with elimination zone highlighting
- **Practice results** — best lap ranking with gap to fastest, lap number, and compound
- **Race / Sprint results** — full classification with grid position, status, and points
- **Lap time comparison** — multi-driver line chart (accurate laps only, y-axis reversed)
- **Telemetry overlay** — 5-channel Plotly subplot: Speed + DRS, Throttle, Gear (stepped), RPM, Brake; fastest lap for any session
- **Tire strategy** — horizontal stint chart by compound per driver

### Live Timing Command Centre (`/live`)
Connects via WebSocket to [OpenF1](https://openf1.org) and auto-detects the session type:

| Session | Display |
|---|---|
| **Race / Sprint** | Animated timing tower with position-change flash, battle detection (< 1 s gap glows gold), tire age bars, flag banner, spotlight card |
| **Qualifying / Sprint Qualifying** | Best-lap tower sorted by time, delta column, elimination zone with pulsing OUT badge |
| **Practice** | Best-lap tower with lap number column, session leader spotlight |
| **Post-session** | Static timing table + weather + fastest lap + race control log |

---

## Tech Stack

| Layer | Tools |
|---|---|
| Backend | Python 3.13, FastAPI, uvicorn, FastF1, pandas, cachetools, httpx |
| Frontend | React 19, TypeScript, Vite 6, React Router, TanStack Query, Plotly |
| Data | FastF1 (lap/telemetry 2018+, standings via Ergast back to 1950), OpenF1 API (live) |

---

## Getting Started

### Prerequisites
- Python 3.10+
- Node.js 18+ (install via [nvm](https://github.com/nvm-sh/nvm))

### Backend

```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

FastF1 caches session data to `backend/cache/` on first load — qualifying and race sessions take 30–60 s the first time.

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Opens at **http://localhost:5173**. The live dashboard is at **http://localhost:5173/live**.

---

## Project Structure

```
f1-analytics-dashboard/
├── backend/
│   ├── app/
│   │   ├── main.py                  # FastAPI app, CORS, lifespan
│   │   ├── routers/
│   │   │   ├── seasons.py           # standings + schedule endpoints
│   │   │   ├── races.py             # session results endpoint
│   │   │   ├── telemetry.py         # laps, strategy, telemetry endpoints
│   │   │   └── live.py              # WebSocket endpoint
│   │   └── services/
│   │       ├── fastf1_client.py     # FastF1 wrapper, session cache, data transforms
│   │       └── live_service.py      # OpenF1 polling loop, WebSocket broadcast
│   └── requirements.txt
└── frontend/
    └── src/
        ├── api/                     # fetch hooks (TanStack Query) + types
        ├── components/              # Layout, RaceTabNav, SessionPicker, StandingsTable…
        ├── context/                 # SeasonContext (year selector)
        ├── hooks/                   # useLiveTiming, useSessionParam
        └── pages/                   # SeasonOverview, RaceDetail, LapComparison,
                                     # TelemetryCompare, TireStrategy, LiveDashboard
```

---

## API Endpoints

```
GET /api/seasons/{year}/schedule
GET /api/seasons/{year}/standings/drivers
GET /api/seasons/{year}/standings/constructors
GET /api/seasons/{year}/races/{round}/results?session=R|Q|FP1|FP2|FP3|S|SQ
GET /api/seasons/{year}/races/{round}/laps?session=...
GET /api/seasons/{year}/races/{round}/strategy?session=...
GET /api/seasons/{year}/races/{round}/telemetry?drivers=VER,NOR&session=...
WS  /api/live/ws
```

---

## Data Sources

- **[FastF1](https://docs.fastf1.dev/)** — lap times, telemetry, tire data (2018+); historical results and standings via the bundled Ergast/Jolpica interface (1950–present)
- **[OpenF1](https://openf1.org)** — free real-time timing API used for the live dashboard

---

*Built by [Joy Patel](https://github.com/joypatel221)*
