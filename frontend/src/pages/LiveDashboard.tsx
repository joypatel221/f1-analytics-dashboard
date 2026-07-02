import { useLayoutEffect, useMemo, useRef } from "react";
import type {
  OpenF1Driver,
  OpenF1Interval,
  OpenF1Lap,
  OpenF1Pit,
  OpenF1RaceControl,
  OpenF1Session,
  OpenF1Stint,
  OpenF1Weather,
} from "../api/liveTypes";
import { useLiveTiming } from "../hooks/useLiveTiming";

// ─── formatters ───────────────────────────────────────────────────────────────

function toNum(v: unknown): number | null {
  if (v == null) return null;
  const n = Number(v);
  return isNaN(n) ? null : n;
}

function fmtLap(secs: unknown): string {
  const n = toNum(secs);
  if (!n || n <= 0) return "—";
  const m = Math.floor(n / 60);
  const s = (n % 60).toFixed(3).padStart(6, "0");
  return `${m}:${s}`;
}

function fmtGap(secs: unknown, isLeader: boolean): string {
  if (isLeader) return "LEADER";
  const n = toNum(secs);
  if (n == null) return "—";
  return `+${n.toFixed(3)}`;
}

function fmtInterval(secs: unknown): string {
  const n = toNum(secs);
  if (n == null || n === 0) return "—";
  return `+${n.toFixed(3)}`;
}

function fmtTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

// ─── constants ────────────────────────────────────────────────────────────────

const COMPOUND_LETTER: Record<string, string> = {
  SOFT: "S",
  MEDIUM: "M",
  HARD: "H",
  INTERMEDIATE: "I",
  WET: "W",
  UNKNOWN: "?",
};

const COMPOUND_COLOR: Record<string, string> = {
  SOFT: "#e8002d",
  MEDIUM: "#ffd700",
  HARD: "#e0e0e0",
  INTERMEDIATE: "#43b02a",
  WET: "#0067ff",
  UNKNOWN: "#666",
};

const FLAG_COLOR: Record<string, string> = {
  GREEN: "#43b02a",
  YELLOW: "#ffd700",
  "DOUBLE YELLOW": "#ff9900",
  RED: "#e10600",
  CHEQUERED: "#ffffff",
  BLUE: "#006aff",
  "BLACK AND WHITE": "#aaa",
  CLEAR: "#43b02a",
};

// ─── data types ───────────────────────────────────────────────────────────────

interface TimingEntry {
  driverNumber: number;
  abbreviation: string;
  teamColor: string;
  teamName: string;
  position: number;
  gapToLeader: number | null;
  interval: number | null;
  lastLapTime: number | null;
  s1: number | null;
  s2: number | null;
  s3: number | null;
  compound: string;
  tireAge: number;
  pitCount: number;
  isLeader: boolean;
}

type SpotlightData =
  | { kind: "flag"; flag: string; color: string; label: string; message: string }
  | { kind: "battle"; a: TimingEntry; b: TimingEntry; gap: number }
  | { kind: "fastest"; driver: OpenF1Driver | undefined; time: number; lapNum: number; teamColor: string }
  | { kind: "leader"; entry: TimingEntry; lap: number }
  | { kind: "empty" };

// ─── data transformation ──────────────────────────────────────────────────────

function buildTimingTower(
  drivers: OpenF1Driver[],
  intervals: OpenF1Interval[],
  laps: OpenF1Lap[],
  stints: OpenF1Stint[],
  pit: OpenF1Pit[],
): TimingEntry[] {
  const driverMap = new Map<number, OpenF1Driver>();
  for (const d of drivers) driverMap.set(d.driver_number, d);

  const latestInterval = new Map<number, OpenF1Interval>();
  for (const iv of intervals) {
    const ex = latestInterval.get(iv.driver_number);
    if (!ex || iv.date > ex.date) latestInterval.set(iv.driver_number, iv);
  }

  const latestLap = new Map<number, OpenF1Lap>();
  for (const lap of laps) {
    if (!lap.lap_duration) continue;
    const ex = latestLap.get(lap.driver_number);
    if (!ex || lap.date_start > ex.date_start) latestLap.set(lap.driver_number, lap);
  }

  const currentStint = new Map<number, OpenF1Stint>();
  for (const s of stints) {
    const ex = currentStint.get(s.driver_number);
    if (!ex || s.stint_number > ex.stint_number) currentStint.set(s.driver_number, s);
  }

  const maxLap = stints.reduce((m, s) => Math.max(m, s.lap_end ?? s.lap_start), 0);

  const pitMap = new Map<number, number>();
  for (const p of pit) pitMap.set(p.driver_number, (pitMap.get(p.driver_number) ?? 0) + 1);

  const entries: TimingEntry[] = [];
  for (const [num, iv] of latestInterval) {
    const driver = driverMap.get(num);
    if (!driver) continue;
    const lap = latestLap.get(num);
    const stint = currentStint.get(num);
    const lapNum = maxLap || (lap?.lap_number ?? 0);
    const age = stint ? Math.max(0, lapNum - stint.lap_start + stint.tyre_age_at_start) : 0;

    entries.push({
      driverNumber: num,
      abbreviation: driver.name_acronym,
      teamColor: driver.team_colour ? `#${driver.team_colour.replace(/^#/, "")}` : "#888",
      teamName: driver.team_name ?? "",
      position: 0,
      gapToLeader: iv.gap_to_leader,
      interval: iv.interval,
      lastLapTime: lap?.lap_duration ?? null,
      s1: lap?.duration_sector_1 ?? null,
      s2: lap?.duration_sector_2 ?? null,
      s3: lap?.duration_sector_3 ?? null,
      compound: stint?.compound ?? "UNKNOWN",
      tireAge: age,
      pitCount: pitMap.get(num) ?? 0,
      isLeader: toNum(iv.gap_to_leader) === 0 || iv.gap_to_leader == null,
    });
  }

  entries.sort((a, b) => {
    if (a.isLeader) return -1;
    if (b.isLeader) return 1;
    const ag = toNum(a.gapToLeader);
    const bg = toNum(b.gapToLeader);
    if (ag == null) return 1;
    if (bg == null) return -1;
    return ag - bg;
  });
  entries.forEach((e, i) => (e.position = i + 1));
  return entries;
}

function isLive(session: OpenF1Session | null): boolean {
  if (!session) return false;
  const now = Date.now();
  const start = new Date(session.date_start).getTime();
  if (now < start) return false;
  if (session.date_end) return now <= new Date(session.date_end).getTime();
  return true;
}

function latestWeather(weather: OpenF1Weather[]): OpenF1Weather | null {
  if (!weather.length) return null;
  return weather.reduce((a, b) => (a.date > b.date ? a : b));
}

function fastestLapEntry(laps: OpenF1Lap[], drivers: OpenF1Driver[]) {
  const valid = laps.filter((l) => l.lap_duration && l.lap_duration > 0);
  if (!valid.length) return null;
  const fl = valid.reduce((a, b) =>
    (a.lap_duration ?? Infinity) < (b.lap_duration ?? Infinity) ? a : b,
  );
  const driver = drivers.find((d) => d.driver_number === fl.driver_number);
  return { lap: fl, driver };
}

function getCurrentLap(laps: OpenF1Lap[]): number {
  if (!laps.length) return 0;
  return Math.max(...laps.map((l) => l.lap_number));
}

interface FlagCondition {
  flag: string;
  color: string;
  label: string;
}

function getActiveFlagCondition(raceControl: OpenF1RaceControl[]): FlagCondition | null {
  if (!raceControl.length) return null;
  const sorted = [...raceControl].sort((a, b) => b.date.localeCompare(a.date));

  // Scan recent messages for SC/VSC/Red flag keywords (message-level detection)
  for (const m of sorted.slice(0, 5)) {
    const msg = m.message.toUpperCase();
    if (msg.includes("SAFETY CAR DEPLOYED") && !msg.includes("ENDING")) {
      return { flag: "SC", color: "#ffd700", label: "SAFETY CAR" };
    }
    if (msg.includes("VIRTUAL SAFETY CAR DEPLOYED") && !msg.includes("ENDING")) {
      return { flag: "VSC", color: "#ff9900", label: "VIRTUAL SAFETY CAR" };
    }
    if (msg.includes("RED FLAG")) {
      return { flag: "RED", color: "#e8002d", label: "RED FLAG" };
    }
    // Clear conditions
    if (
      msg.includes("SAFETY CAR IN THIS LAP") ||
      msg.includes("SAFETY CAR ENDING") ||
      msg.includes("GREEN FLAG")
    ) {
      return null;
    }
  }

  // Fall back to flag field
  for (const m of sorted) {
    if (!m.flag) continue;
    if (m.flag === "YELLOW") return { flag: "YELLOW", color: "#ffd700", label: "YELLOW FLAG" };
    if (m.flag === "DOUBLE YELLOW") return { flag: "DOUBLE YELLOW", color: "#ff9900", label: "DOUBLE YELLOW" };
    if (m.flag === "RED") return { flag: "RED", color: "#e8002d", label: "RED FLAG" };
    if (m.flag === "GREEN" || m.flag === "CLEAR") return null;
    break;
  }
  return null;
}

function getBattles(tower: TimingEntry[]): Set<number> {
  const s = new Set<number>();
  for (let i = 1; i < tower.length; i++) {
    const interval = tower[i].interval;
    if (interval !== null && interval < 1.0) {
      s.add(tower[i].driverNumber);
      s.add(tower[i - 1].driverNumber);
    }
  }
  return s;
}

function tireAgeColor(age: number): string {
  if (age < 8) return "#43b02a";
  if (age < 18) return "#ffd700";
  if (age < 28) return "#ff9900";
  return "#e8002d";
}

// ─── shared sub-components ────────────────────────────────────────────────────

function TireBadge({ compound }: { compound: string }) {
  const letter = COMPOUND_LETTER[compound] ?? "?";
  const color = COMPOUND_COLOR[compound] ?? "#666";
  return (
    <span className="tire-badge" style={{ color, borderColor: color }}>
      {letter}
    </span>
  );
}

// ─── post-race sub-components (unchanged) ─────────────────────────────────────

function TimingRow({ entry, rank }: { entry: TimingEntry; rank: number }) {
  const posClass = rank <= 3 ? `pos-top-${rank}` : "";
  return (
    <tr className={`timing-row ${posClass}`}>
      <td className="col-pos">{rank}</td>
      <td className="col-bar">
        <span className="team-bar" style={{ background: entry.teamColor }} />
      </td>
      <td className="col-abbr">{entry.abbreviation}</td>
      <td className="col-tire">
        <TireBadge compound={entry.compound} />
      </td>
      <td className="col-age">{entry.tireAge > 0 ? entry.tireAge : "—"}</td>
      <td className="col-laptime">{fmtLap(entry.lastLapTime)}</td>
      <td className="col-s1">{fmtLap(entry.s1)}</td>
      <td className="col-s2">{fmtLap(entry.s2)}</td>
      <td className="col-s3">{fmtLap(entry.s3)}</td>
      <td className={`col-gap ${entry.isLeader ? "gap-leader" : ""}`}>
        {fmtGap(entry.gapToLeader, entry.isLeader)}
      </td>
      <td className="col-int">{fmtInterval(entry.interval)}</td>
      <td className="col-pit">{entry.pitCount || "—"}</td>
    </tr>
  );
}

function WeatherPanel({ w }: { w: OpenF1Weather | null }) {
  if (!w)
    return (
      <div className="lv-panel">
        <div className="lv-panel-title">WEATHER</div>
        <p className="lv-muted">No data</p>
      </div>
    );
  return (
    <div className="lv-panel">
      <div className="lv-panel-title">WEATHER</div>
      <div className="weather-grid">
        <span className="weather-label">Air</span>
        <span className="weather-val">{w.air_temperature.toFixed(1)}°C</span>
        <span className="weather-label">Track</span>
        <span className="weather-val">{w.track_temperature.toFixed(1)}°C</span>
        <span className="weather-label">Wind</span>
        <span className="weather-val">{w.wind_speed.toFixed(1)} km/h</span>
        <span className="weather-label">Humidity</span>
        <span className="weather-val">{w.humidity.toFixed(0)}%</span>
        <span className="weather-label">Rain</span>
        <span className="weather-val">{w.rainfall > 0 ? `${w.rainfall.toFixed(1)} mm` : "Dry"}</span>
        <span className="weather-label">Pressure</span>
        <span className="weather-val">{w.pressure.toFixed(0)} hPa</span>
      </div>
    </div>
  );
}

function RaceControlPanel({ messages }: { messages: OpenF1RaceControl[] }) {
  const sorted = [...messages].sort((a, b) => (a.date > b.date ? -1 : 1)).slice(0, 8);
  return (
    <div className="lv-panel lv-panel-scroll">
      <div className="lv-panel-title">RACE CONTROL</div>
      {sorted.length === 0 && <p className="lv-muted">No messages</p>}
      {sorted.map((m, i) => {
        const color = m.flag ? (FLAG_COLOR[m.flag] ?? "#aaa") : "#8a8d96";
        return (
          <div key={i} className="rc-message">
            <span className="rc-dot" style={{ background: color }} />
            <span className="rc-time">{fmtTime(m.date)}</span>
            <span className="rc-text">{m.message}</span>
          </div>
        );
      })}
    </div>
  );
}

function FastestLapPanel({ laps, drivers }: { laps: OpenF1Lap[]; drivers: OpenF1Driver[] }) {
  const fl = useMemo(
    () => fastestLapEntry(Array.isArray(laps) ? laps : [], Array.isArray(drivers) ? drivers : []),
    [laps, drivers],
  );
  if (!fl)
    return (
      <div className="lv-panel">
        <div className="lv-panel-title">FASTEST LAP</div>
        <p className="lv-muted">No data</p>
      </div>
    );
  return (
    <div className="lv-panel">
      <div className="lv-panel-title">FASTEST LAP</div>
      <div className="fl-driver">{fl.driver?.name_acronym ?? `#${fl.lap.driver_number}`}</div>
      <div className="fl-time">{fmtLap(fl.lap.lap_duration)}</div>
      {fl.lap.lap_number > 0 && <div className="fl-lapnum lv-muted">Lap {fl.lap.lap_number}</div>}
    </div>
  );
}

// ─── live race mode sub-components ───────────────────────────────────────────

function FlagBanner({ condition }: { condition: FlagCondition }) {
  return (
    <div
      className="flag-banner"
      style={{ background: condition.color + "18", borderColor: condition.color }}
    >
      <span className="flag-banner-dot" style={{ background: condition.color }} />
      <span className="flag-banner-label" style={{ color: condition.color }}>
        {condition.label}
      </span>
    </div>
  );
}

function RaceStatusBar({ lap, session }: { lap: number; session: OpenF1Session | null }) {
  return (
    <div className="race-status-bar">
      {lap > 0 ? (
        <div className="rs-lap">
          <span className="rs-lap-label">LAP</span>
          <span className="rs-lap-num">{lap}</span>
        </div>
      ) : (
        <div className="rs-lap-forming">FORMATION LAP</div>
      )}
      {session && (
        <div className="rs-session">
          <span className="rs-gp">
            {session.year} {session.country_name}
          </span>
          <span className="rs-type">{session.session_name}</span>
        </div>
      )}
      <div className="rs-pulse">
        <span className="rs-pulse-dot" />
        LIVE
      </div>
    </div>
  );
}

function LiveTimingRow({
  entry,
  rank,
  isBattle,
  animation,
}: {
  entry: TimingEntry;
  rank: number;
  isBattle: boolean;
  animation: "promote" | "demote" | null;
}) {
  const posClass = rank <= 3 ? `pos-top-${rank}` : "";
  const animClass =
    animation === "promote" ? "row-promoted" : animation === "demote" ? "row-demoted" : "";
  const ageColor = tireAgeColor(entry.tireAge);

  return (
    <tr
      className={`timing-row live-timing-row ${posClass} ${animClass} ${isBattle ? "row-battle" : ""}`}
    >
      <td className="col-pos">
        {rank <= 3 ? (
          <span className="lv-pos-medal">{rank}</span>
        ) : (
          rank
        )}
      </td>
      <td className="col-bar">
        <span className="team-bar" style={{ background: entry.teamColor }} />
      </td>
      <td className="col-abbr" style={{ color: entry.teamColor }}>
        {entry.abbreviation}
      </td>
      <td className="col-tire">
        <TireBadge compound={entry.compound} />
      </td>
      <td className="col-age">
        {entry.tireAge > 0 ? (
          <span style={{ color: ageColor, fontWeight: 600 }}>{entry.tireAge}</span>
        ) : (
          "—"
        )}
      </td>
      <td className="col-laptime">{fmtLap(entry.lastLapTime)}</td>
      <td className="col-s1">{fmtLap(entry.s1)}</td>
      <td className="col-s2">{fmtLap(entry.s2)}</td>
      <td className="col-s3">{fmtLap(entry.s3)}</td>
      <td className={`col-gap ${entry.isLeader ? "gap-leader" : ""}`}>
        {fmtGap(entry.gapToLeader, entry.isLeader)}
      </td>
      <td className="col-int">
        {isBattle && !entry.isLeader ? (
          <span className="battle-int">{fmtInterval(entry.interval)}</span>
        ) : (
          fmtInterval(entry.interval)
        )}
      </td>
      <td className="col-pit">{entry.pitCount || "—"}</td>
    </tr>
  );
}

function SpotlightCard({ spotlight }: { spotlight: SpotlightData }) {
  if (spotlight.kind === "empty") return null;

  if (spotlight.kind === "flag") {
    return (
      <div
        className="spotlight-card spotlight-flag"
        style={{ borderLeftColor: spotlight.color }}
      >
        <div className="sp-label">TRACK STATUS</div>
        <div className="sp-flag-name" style={{ color: spotlight.color }}>
          {spotlight.label}
        </div>
        <div className="sp-flag-msg">{spotlight.message}</div>
      </div>
    );
  }

  if (spotlight.kind === "battle") {
    const { a, b, gap } = spotlight;
    return (
      <div className="spotlight-card spotlight-battle">
        <div className="sp-label">BATTLE</div>
        <div className="sp-battle-drivers">
          <div className="sp-driver">
            <span className="sp-driver-pos">P{a.position}</span>
            <span className="sp-driver-code" style={{ color: a.teamColor }}>
              {a.abbreviation}
            </span>
          </div>
          <div className="sp-battle-gap">
            <span className="sp-gap-val">{gap.toFixed(3)}s</span>
            <span className="sp-gap-label">APART</span>
          </div>
          <div className="sp-driver sp-driver-behind">
            <span className="sp-driver-pos">P{b.position}</span>
            <span className="sp-driver-code" style={{ color: b.teamColor }}>
              {b.abbreviation}
            </span>
          </div>
        </div>
        <div className="sp-battle-teams">
          <span style={{ color: a.teamColor + "aa", fontSize: 9 }}>{a.teamName}</span>
          <span style={{ color: b.teamColor + "aa", fontSize: 9 }}>{b.teamName}</span>
        </div>
      </div>
    );
  }

  if (spotlight.kind === "fastest") {
    const { driver, time, lapNum, teamColor } = spotlight;
    const abbr = driver?.name_acronym ?? "—";
    return (
      <div className="spotlight-card spotlight-fastest">
        <div className="sp-label">FASTEST LAP</div>
        <div className="sp-fl-driver" style={{ color: teamColor }}>
          {abbr}
        </div>
        <div className="sp-fl-time">{fmtLap(time)}</div>
        {lapNum > 0 && <div className="sp-fl-lap lv-muted">Lap {lapNum}</div>}
      </div>
    );
  }

  if (spotlight.kind === "leader") {
    const { entry, lap } = spotlight;
    return (
      <div className="spotlight-card spotlight-leader" style={{ borderLeftColor: entry.teamColor }}>
        <div className="sp-label">RACE LEADER</div>
        <div className="sp-lead-driver" style={{ color: entry.teamColor }}>
          {entry.abbreviation}
        </div>
        <div className="sp-lead-team">{entry.teamName}</div>
        {lap > 0 && <div className="sp-lead-lap lv-muted">Lap {lap}</div>}
        <div className="sp-lead-tire">
          <TireBadge compound={entry.compound} />
          <span
            className="sp-lead-age"
            style={{ color: tireAgeColor(entry.tireAge) }}
          >
            {entry.tireAge > 0 ? `Age ${entry.tireAge}` : "New set"}
          </span>
        </div>
      </div>
    );
  }

  return null;
}

function TireAgePanel({ tower }: { tower: TimingEntry[] }) {
  if (!tower.length) return null;
  const hardMax = 35;

  return (
    <div className="lv-panel">
      <div className="lv-panel-title">TIRE AGE</div>
      <div className="tire-age-list">
        {tower.slice(0, 12).map((e) => {
          const ageColor = tireAgeColor(e.tireAge);
          const barPct = Math.min(100, (e.tireAge / hardMax) * 100);
          return (
            <div key={e.driverNumber} className="tire-age-row">
              <span className="tar-abbr" style={{ color: e.teamColor }}>
                {e.abbreviation}
              </span>
              <span className="tar-badge">
                <TireBadge compound={e.compound} />
              </span>
              <div className="tar-bar-wrap">
                <div
                  className={`tar-bar ${e.tireAge >= 28 ? "tar-bar-critical" : ""}`}
                  style={{ width: `${barPct}%`, background: ageColor }}
                />
              </div>
              <span className="tar-age" style={{ color: ageColor }}>
                {e.tireAge > 0 ? e.tireAge : "—"}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function LiveRCFeed({ messages }: { messages: OpenF1RaceControl[] }) {
  const sorted = useMemo(
    () => [...messages].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6),
    [messages],
  );

  return (
    <div className="lv-panel lv-panel-scroll">
      <div className="lv-panel-title">RACE CONTROL</div>
      {sorted.length === 0 && <p className="lv-muted">No messages</p>}
      {sorted.map((m, i) => {
        const color = m.flag ? (FLAG_COLOR[m.flag] ?? "#8a8d96") : "#8a8d96";
        return (
          <div
            key={`${m.date}-${i}`}
            className="rc-message rc-message-live"
            style={{ animationDelay: `${i * 0.05}s` }}
          >
            <span className="rc-dot" style={{ background: color }} />
            <span className="rc-time">{fmtTime(m.date)}</span>
            <span className="rc-text">{m.message}</span>
          </div>
        );
      })}
    </div>
  );
}

// ─── Session mode detection ───────────────────────────────────────────────────

type SessionMode = "race" | "qualifying" | "sprint" | "sprint_qualifying" | "practice";

function getSessionMode(sessionType: string | undefined): SessionMode {
  const st = (sessionType ?? "").toLowerCase();
  if (st.includes("sprint") && st.includes("qualify")) return "sprint_qualifying";
  if (st.includes("sprint") && st.includes("shootout")) return "sprint_qualifying";
  if (st.includes("sprint")) return "sprint";
  if (st.includes("qualify")) return "qualifying";
  if (st.includes("practice")) return "practice";
  return "race";
}

function isNonRaceMode(mode: SessionMode): boolean {
  return mode === "qualifying" || mode === "sprint_qualifying" || mode === "practice";
}

// ─── Qualifying / Practice tower ──────────────────────────────────────────────

interface QualEntry {
  driverNumber: number;
  abbreviation: string;
  teamColor: string;
  teamName: string;
  position: number;
  bestLapTime: number | null;
  gapToFirst: number | null;
  compound: string;
  tireAge: number;
  pitCount: number;
  lapNumber: number;
}

function buildQualifyingTower(
  drivers: OpenF1Driver[],
  laps: OpenF1Lap[],
  stints: OpenF1Stint[],
  pit: OpenF1Pit[],
): QualEntry[] {
  const driverMap = new Map<number, OpenF1Driver>();
  for (const d of drivers) driverMap.set(d.driver_number, d);

  // Best valid lap per driver
  const bestLaps = new Map<number, OpenF1Lap>();
  for (const lap of laps) {
    if (!lap.lap_duration || lap.lap_duration <= 0 || lap.is_pit_out_lap) continue;
    const ex = bestLaps.get(lap.driver_number);
    if (!ex || lap.lap_duration < (ex.lap_duration ?? Infinity)) {
      bestLaps.set(lap.driver_number, lap);
    }
  }

  // Current stint per driver
  const currentStint = new Map<number, OpenF1Stint>();
  for (const s of stints) {
    const ex = currentStint.get(s.driver_number);
    if (!ex || s.stint_number > ex.stint_number) currentStint.set(s.driver_number, s);
  }

  // Max lap seen (for tyre age estimate)
  const latestLap = new Map<number, number>();
  for (const lap of laps) {
    const ex = latestLap.get(lap.driver_number) ?? 0;
    if (lap.lap_number > ex) latestLap.set(lap.driver_number, lap.lap_number);
  }

  const pitMap = new Map<number, number>();
  for (const p of pit) pitMap.set(p.driver_number, (pitMap.get(p.driver_number) ?? 0) + 1);

  const entries: QualEntry[] = [];
  for (const [num, driver] of driverMap) {
    const lap = bestLaps.get(num) ?? null;
    const stint = currentStint.get(num);
    const lapNum = latestLap.get(num) ?? 0;
    const age = stint ? Math.max(0, lapNum - stint.lap_start + stint.tyre_age_at_start) : 0;
    entries.push({
      driverNumber: num,
      abbreviation: driver.name_acronym,
      teamColor: driver.team_colour ? `#${driver.team_colour.replace(/^#/, "")}` : "#888",
      teamName: driver.team_name ?? "",
      position: 0,
      bestLapTime: lap?.lap_duration ?? null,
      gapToFirst: null,
      compound: stint?.compound ?? "UNKNOWN",
      tireAge: age,
      pitCount: pitMap.get(num) ?? 0,
      lapNumber: lapNum,
    });
  }

  entries.sort((a, b) => {
    if (a.bestLapTime == null) return 1;
    if (b.bestLapTime == null) return -1;
    return a.bestLapTime - b.bestLapTime;
  });

  const fastest = entries[0]?.bestLapTime ?? null;
  entries.forEach((e, i) => {
    e.position = i + 1;
    e.gapToFirst =
      fastest != null && e.bestLapTime != null && i > 0 ? e.bestLapTime - fastest : null;
  });

  return entries;
}

// Qual elimination zone: Q1 = pos 16+, Q2 = pos 11+, Q3 = no zone
function getEliminationZone(total: number): number | null {
  if (total >= 18) return 16; // Q1 — bottom 5 of ~20
  if (total >= 12) return 11; // Q2 — bottom 5 of ~15
  return null;               // Q3 / unknown
}

function QualTimingRow({
  entry,
  rank,
  mode,
  eliminationZone,
}: {
  entry: QualEntry;
  rank: number;
  mode: SessionMode;
  eliminationZone: number | null;
}) {
  const isEliminated = eliminationZone !== null && rank >= eliminationZone;
  const posClass = rank <= 3 ? `pos-top-${rank}` : "";

  return (
    <tr className={`timing-row live-timing-row ${posClass} ${isEliminated ? "qual-eliminated-row" : ""}`}>
      <td className="col-pos">
        {rank <= 3 ? <span className="lv-pos-medal">{rank}</span> : rank}
      </td>
      <td className="col-bar">
        <span className="team-bar" style={{ background: entry.teamColor }} />
      </td>
      <td className="col-abbr" style={{ color: entry.teamColor }}>{entry.abbreviation}</td>
      <td className="col-tire"><TireBadge compound={entry.compound} /></td>
      <td className="col-laptime">{fmtLap(entry.bestLapTime)}</td>
      <td className="col-gap">
        {entry.gapToFirst != null
          ? <span className="qual-gap">{`+${entry.gapToFirst.toFixed(3)}`}</span>
          : rank === 1 ? <span className="gap-leader">FASTEST</span> : "—"}
      </td>
      {mode !== "practice" && isEliminated && (
        <td className="col-qual-zone qual-zone-out">OUT</td>
      )}
      {mode !== "practice" && !isEliminated && (
        <td className="col-qual-zone" />
      )}
      {mode === "practice" && (
        <td className="col-pit" style={{ color: "var(--muted)" }}>
          {entry.lapNumber > 0 ? `L${entry.lapNumber}` : "—"}
        </td>
      )}
    </tr>
  );
}

// Spotlight for qualifying mode: fastest driver + recent improvements
function QualSpotlight({ tower, mode }: { tower: QualEntry[]; mode: SessionMode }) {
  if (!tower.length) return null;
  const p1 = tower[0];
  const modeLabel = mode === "sprint_qualifying" ? "SPRINT QUALIFYING" : mode === "qualifying" ? "QUALIFYING" : "PRACTICE";

  return (
    <div className="spotlight-card spotlight-leader" style={{ borderLeftColor: p1.teamColor }}>
      <div className="sp-label">{modeLabel} LEADER</div>
      <div className="sp-lead-driver" style={{ color: p1.teamColor }}>{p1.abbreviation}</div>
      <div className="sp-lead-team">{p1.teamName}</div>
      <div className="sp-fl-time" style={{ marginTop: 6 }}>{fmtLap(p1.bestLapTime)}</div>
      <div className="sp-lead-tire">
        <TireBadge compound={p1.compound} />
        {p1.tireAge > 0 && (
          <span className="sp-lead-age" style={{ color: tireAgeColor(p1.tireAge) }}>
            Age {p1.tireAge}
          </span>
        )}
      </div>
    </div>
  );
}

// ─── LiveQualView — qualifying / FP / sprint qualifying live mode ──────────────

function LiveQualView({
  tower,
  state,
  mode,
}: {
  tower: QualEntry[];
  state: {
    session: OpenF1Session | null;
    laps: OpenF1Lap[];
    weather: OpenF1Weather[];
    raceControl: OpenF1RaceControl[];
    stints: OpenF1Stint[];
    pit: OpenF1Pit[];
  };
  mode: SessionMode;
}) {
  const flagCondition = useMemo(
    () => getActiveFlagCondition(state.raceControl),
    [state.raceControl],
  );
  const weather = useMemo(() => latestWeather(state.weather), [state.weather]);
  const eliminationZone = getEliminationZone(tower.length);

  const modeBadge =
    mode === "sprint_qualifying" ? "SPRINT QUALIFYING" :
    mode === "qualifying"        ? "QUALIFYING" :
    mode === "practice"          ? (state.session?.session_name?.toUpperCase() ?? "PRACTICE") :
    "SPRINT";

  return (
    <div className="live-race-mode">
      {flagCondition && <FlagBanner condition={flagCondition} />}

      {/* Status bar */}
      <div className="race-status-bar">
        <div className="rs-lap rs-qual-badge">{modeBadge}</div>
        {state.session && (
          <div className="rs-session">
            <span className="rs-gp">{state.session.year} {state.session.country_name}</span>
            <span className="rs-type">{state.session.circuit_short_name}</span>
          </div>
        )}
        <div className="rs-pulse"><span className="rs-pulse-dot" />LIVE</div>
      </div>

      <div className="live-race-body">
        {/* Qualifying timing tower */}
        <div className="live-tower-col">
          {tower.length === 0 ? (
            <p className="lv-muted lv-center">Waiting for lap times…</p>
          ) : (
            <table className="timing-table">
              <thead>
                <tr>
                  <th className="col-pos">P</th>
                  <th className="col-bar" />
                  <th className="col-abbr">DRV</th>
                  <th className="col-tire">T</th>
                  <th className="col-laptime">BEST LAP</th>
                  <th className="col-gap">DELTA</th>
                  <th className={mode === "practice" ? "col-pit" : "col-qual-zone"}>
                    {mode === "practice" ? "LAP" : ""}
                  </th>
                </tr>
              </thead>
              <tbody>
                {tower.map((entry) => (
                  <QualTimingRow
                    key={entry.driverNumber}
                    entry={entry}
                    rank={entry.position}
                    mode={mode}
                    eliminationZone={eliminationZone}
                  />
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Right sidebar */}
        <div className="live-right-col">
          <QualSpotlight tower={tower} mode={mode} />
          <WeatherPanel w={weather} />
          <LiveRCFeed messages={state.raceControl} />
        </div>
      </div>
    </div>
  );
}

// ─── LiveRaceView ─────────────────────────────────────────────────────────────

function LiveRaceView({
  tower,
  state,
}: {
  tower: TimingEntry[];
  state: {
    session: OpenF1Session | null;
    laps: OpenF1Lap[];
    drivers: OpenF1Driver[];
    weather: OpenF1Weather[];
    raceControl: OpenF1RaceControl[];
    stints: OpenF1Stint[];
    pit: OpenF1Pit[];
  };
}) {
  const currentLap = useMemo(() => getCurrentLap(state.laps), [state.laps]);
  const flagCondition = useMemo(
    () => getActiveFlagCondition(state.raceControl),
    [state.raceControl],
  );
  const battles = useMemo(() => getBattles(tower), [tower]);
  const weather = useMemo(() => latestWeather(state.weather), [state.weather]);

  // Track position changes for flash animation
  const prevPositionsRef = useRef<Map<number, number>>(new Map());
  const animations = new Map<number, "promote" | "demote">();
  for (const e of tower) {
    const prev = prevPositionsRef.current.get(e.driverNumber);
    if (prev !== undefined && prev !== e.position) {
      animations.set(e.driverNumber, e.position < prev ? "promote" : "demote");
    }
  }
  useLayoutEffect(() => {
    for (const e of tower) prevPositionsRef.current.set(e.driverNumber, e.position);
  });

  // Track fastest lap for spotlight
  const flEntry = useMemo(
    () => fastestLapEntry(state.laps, state.drivers),
    [state.laps, state.drivers],
  );
  const flTrackRef = useRef<{
    time: number | null;
    driverNum: number | undefined;
    shownAt: number;
  }>({ time: null, driverNum: undefined, shownAt: 0 });

  if (flEntry) {
    const changed =
      flEntry.driver?.driver_number !== flTrackRef.current.driverNum ||
      flEntry.lap.lap_duration !== flTrackRef.current.time;
    if (changed) {
      flTrackRef.current = {
        time: flEntry.lap.lap_duration,
        driverNum: flEntry.driver?.driver_number,
        shownAt: Date.now(),
      };
    }
  }
  const flIsRecent =
    flTrackRef.current.shownAt > 0 && Date.now() - flTrackRef.current.shownAt < 30000;

  // Compute spotlight data
  const spotlight = useMemo((): SpotlightData => {
    // Priority 1: active flag / safety car
    if (flagCondition) {
      const rc = [...state.raceControl].sort((a, b) => b.date.localeCompare(a.date));
      const rcMsg = rc.find((m) => {
        const msg = m.message.toUpperCase();
        return (
          msg.includes(flagCondition.flag) ||
          (flagCondition.flag === "SC" && msg.includes("SAFETY CAR")) ||
          (flagCondition.flag === "VSC" && msg.includes("VIRTUAL SAFETY CAR"))
        );
      });
      return {
        kind: "flag",
        flag: flagCondition.flag,
        color: flagCondition.color,
        label: flagCondition.label,
        message: rcMsg?.message ?? flagCondition.label,
      };
    }

    // Priority 2: battle (find the most prominent one, lowest positions)
    for (let i = 0; i < tower.length - 1; i++) {
      if (
        battles.has(tower[i].driverNumber) &&
        battles.has(tower[i + 1].driverNumber)
      ) {
        return {
          kind: "battle",
          a: tower[i],
          b: tower[i + 1],
          gap: tower[i + 1].interval ?? 0,
        };
      }
    }

    // Priority 3: new fastest lap (last 30s)
    if (flIsRecent && flEntry) {
      const flDriver = state.drivers.find(
        (d) => d.driver_number === flEntry.driver?.driver_number,
      );
      const teamColor = flDriver?.team_colour ? `#${flDriver.team_colour}` : "#a78bfa";
      return {
        kind: "fastest",
        driver: flEntry.driver,
        time: flEntry.lap.lap_duration ?? 0,
        lapNum: flEntry.lap.lap_number,
        teamColor,
      };
    }

    // Priority 4: leader info
    if (tower.length > 0) {
      return { kind: "leader", entry: tower[0], lap: currentLap };
    }

    return { kind: "empty" };
  }, [flagCondition, battles, flIsRecent, flEntry, tower, currentLap, state.raceControl, state.drivers]);

  return (
    <div className="live-race-mode">
      {flagCondition && <FlagBanner condition={flagCondition} />}
      <RaceStatusBar lap={currentLap} session={state.session} />

      <div className="live-race-body">
        {/* Timing tower */}
        <div className="live-tower-col">
          {tower.length === 0 ? (
            <p className="lv-muted lv-center">Waiting for timing data…</p>
          ) : (
            <table className="timing-table">
              <thead>
                <tr>
                  <th className="col-pos">P</th>
                  <th className="col-bar" />
                  <th className="col-abbr">DRV</th>
                  <th className="col-tire">T</th>
                  <th className="col-age">AGE</th>
                  <th className="col-laptime">LAST LAP</th>
                  <th className="col-s1">S1</th>
                  <th className="col-s2">S2</th>
                  <th className="col-s3">S3</th>
                  <th className="col-gap">GAP</th>
                  <th className="col-int">INT</th>
                  <th className="col-pit">PIT</th>
                </tr>
              </thead>
              <tbody>
                {tower.map((entry) => (
                  <LiveTimingRow
                    key={entry.driverNumber}
                    entry={entry}
                    rank={entry.position}
                    isBattle={battles.has(entry.driverNumber)}
                    animation={animations.get(entry.driverNumber) ?? null}
                  />
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Right sidebar */}
        <div className="live-right-col">
          <SpotlightCard key={spotlight.kind} spotlight={spotlight} />
          <TireAgePanel tower={tower} />
          <WeatherPanel w={weather} />
          <LiveRCFeed messages={state.raceControl} />
        </div>
      </div>
    </div>
  );
}

// ─── main page ────────────────────────────────────────────────────────────────

export default function LiveDashboard() {
  const { state, connected } = useLiveTiming();

  const toArr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

  const mode = getSessionMode(state?.session?.session_type);
  const nonRace = isNonRaceMode(mode);

  // Race tower (interval-based) — only meaningful during race/sprint
  const raceTower = useMemo(() => {
    if (!state || nonRace) return [];
    return buildTimingTower(
      toArr(state.drivers),
      toArr(state.intervals),
      toArr(state.laps),
      toArr(state.stints),
      toArr(state.pit),
    );
  }, [state, nonRace]);

  // Qualifying / FP tower (lap-based)
  const qualTower = useMemo(() => {
    if (!state || !nonRace) return [];
    return buildQualifyingTower(
      toArr(state.drivers),
      toArr(state.laps),
      toArr(state.stints),
      toArr(state.pit),
    );
  }, [state, nonRace]);

  const weather = useMemo(
    () => (state && Array.isArray(state.weather) ? latestWeather(state.weather) : null),
    [state],
  );

  const live = state ? isLive(state.session) : false;
  const session = state?.session ?? null;

  return (
    <div className="live-dashboard">
      {/* Session header — shown in both modes */}
      <div className="lv-header">
        <div className="lv-session-info">
          <span className={`lv-badge ${live ? "lv-badge-live" : "lv-badge-past"}`}>
            {live ? "● LIVE" : "LATEST SESSION"}
          </span>
          {session ? (
            <>
              <span className="lv-session-name">
                {session.year} {session.country_name} — {session.session_name}
              </span>
              <span className="lv-circuit lv-muted">
                {session.location} · {session.circuit_short_name}
              </span>
            </>
          ) : (
            <span className="lv-muted">Waiting for session data…</span>
          )}
        </div>
        <div className={`lv-conn ${connected ? "lv-conn-ok" : "lv-conn-off"}`}>
          {connected ? "● Connected" : "○ Reconnecting…"}
        </div>
      </div>

      {live && state && nonRace ? (
        // ── Live qualifying / FP / sprint-qual mode ──
        <LiveQualView tower={qualTower} state={state} mode={mode} />
      ) : live && state ? (
        // ── Live race / sprint mode: animated graphics ──
        <LiveRaceView tower={raceTower} state={state} />
      ) : (
        // ── Post-race / static mode: clean timing table ──
        <div className="lv-body">
          <div className="lv-tower-wrap">
            {raceTower.length === 0 ? (
              <p className="lv-muted lv-center">
                {!state
                  ? "Connecting…"
                  : "No interval data available for this completed session — timing tower populates during live sessions."}
              </p>
            ) : (
              <table className="timing-table">
                <thead>
                  <tr>
                    <th className="col-pos">P</th>
                    <th className="col-bar" />
                    <th className="col-abbr">DRV</th>
                    <th className="col-tire">T</th>
                    <th className="col-age">AGE</th>
                    <th className="col-laptime">LAST LAP</th>
                    <th className="col-s1">S1</th>
                    <th className="col-s2">S2</th>
                    <th className="col-s3">S3</th>
                    <th className="col-gap">GAP</th>
                    <th className="col-int">INT</th>
                    <th className="col-pit">PIT</th>
                  </tr>
                </thead>
                <tbody>
                  {raceTower.map((entry) => (
                    <TimingRow key={entry.driverNumber} entry={entry} rank={entry.position} />
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="lv-sidebar">
            <WeatherPanel w={weather} />
            <FastestLapPanel
              laps={Array.isArray(state?.laps) ? state.laps : []}
              drivers={Array.isArray(state?.drivers) ? state.drivers : []}
            />
            <RaceControlPanel
              messages={Array.isArray(state?.raceControl) ? state.raceControl : []}
            />
          </div>
        </div>
      )}
    </div>
  );
}
