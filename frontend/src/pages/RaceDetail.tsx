import { Link, useParams } from "react-router-dom";
import { useSessionResults, useSchedule } from "../api/client";
import type { PracticeResult, QualifyingResult, RaceResult } from "../api/types";
import RaceTabNav from "../components/RaceTabNav";
import SessionPicker from "../components/SessionPicker";
import { useSeason } from "../context/SeasonContext";
import { isQualifyingSession, isPracticeSession, useSessionParam } from "../hooks/useSessionParam";

// ─── formatters ───────────────────────────────────────────────────────────────

function fmtLapTime(secs: number | null): string {
  if (secs == null || secs <= 0) return "—";
  const m = Math.floor(secs / 60);
  const s = (secs % 60).toFixed(3).padStart(6, "0");
  return `${m}:${s}`;
}

function fmtGap(secs: number): string {
  if (secs === 0) return "—";
  return `+${secs.toFixed(3)}`;
}

const COMPOUND_COLOR: Record<string, string> = {
  SOFT: "#e8002d",
  MEDIUM: "#ffd700",
  HARD: "#e0e0e0",
  INTERMEDIATE: "#43b02a",
  WET: "#0067ff",
};

// ─── Qualifying results table ─────────────────────────────────────────────────

function QualifyingTable({ results, sessionKey }: { results: QualifyingResult[]; sessionKey: string }) {
  const isSprint = sessionKey === "SQ";
  const [q1L, q2L, q3L] = isSprint ? ["SQ1", "SQ2", "SQ3"] : ["Q1", "Q2", "Q3"];
  const maxPos = results.length;
  // In a full Q1: 20 drivers, bottom 5 (16-20) eliminated
  // In Q2: 15 drivers, bottom 5 (11-15) eliminated
  const eliminatedFrom = maxPos > 12 ? maxPos - 4 : null;

  return (
    <div className="panel">
      <table className="results-table">
        <thead>
          <tr>
            <th>Pos</th><th>Driver</th><th>Team</th>
            <th>{q1L}</th><th>{q2L}</th><th>{q3L}</th>
          </tr>
        </thead>
        <tbody>
          {results.map((r) => (
            <tr key={r.driverCode} className={eliminatedFrom && (r.position ?? 0) >= eliminatedFrom ? "qres-row-out" : ""}>
              <td>{r.position ?? "—"}</td>
              <td>{r.fullName}</td>
              <td style={r.teamColor ? { borderLeft: `3px solid #${r.teamColor}`, paddingLeft: 8 } : undefined}>{r.team}</td>
              <td className="qtime">{fmtLapTime(r.q1)}</td>
              <td className={`qtime ${r.q2 == null ? "qtime-na" : ""}`}>{fmtLapTime(r.q2)}</td>
              <td className={`qtime ${r.q3 == null ? "qtime-na" : ""}`}>{fmtLapTime(r.q3)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── Practice results table ───────────────────────────────────────────────────

function PracticeTable({ results }: { results: PracticeResult[] }) {
  return (
    <div className="panel">
      <table className="results-table">
        <thead>
          <tr>
            <th>Pos</th><th>Driver</th><th>Team</th>
            <th>Best Lap</th><th>Gap</th><th>Lap #</th><th>Tyre</th>
          </tr>
        </thead>
        <tbody>
          {results.map((r) => {
            const compound = r.compound?.toUpperCase() ?? "";
            const cColor = COMPOUND_COLOR[compound];
            return (
              <tr key={r.driverCode}>
                <td>{r.position}</td>
                <td>{r.fullName}</td>
                <td style={r.teamColor ? { borderLeft: `3px solid #${r.teamColor}`, paddingLeft: 8 } : undefined}>{r.team}</td>
                <td className="qtime">{fmtLapTime(r.bestLapTime)}</td>
                <td className="qtime-gap">{fmtGap(r.gapToLeader)}</td>
                <td style={{ color: "var(--muted)" }}>{r.lapNumber ?? "—"}</td>
                <td>
                  {compound ? (
                    <span className="compound-chip" style={{ color: cColor, borderColor: cColor }}>{compound[0]}</span>
                  ) : "—"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ─── Race / Sprint results table ──────────────────────────────────────────────

function RaceTable({ results }: { results: RaceResult[] }) {
  return (
    <div className="panel">
      <table className="results-table">
        <thead>
          <tr>
            <th>Pos</th><th>Driver</th><th>Team</th>
            <th>Grid</th><th>Laps</th><th>Status</th><th>Pts</th>
          </tr>
        </thead>
        <tbody>
          {results.map((r) => (
            <tr key={r.driverCode}>
              <td>{r.classifiedPosition}</td>
              <td>{r.fullName}</td>
              <td style={r.teamColor ? { borderLeft: `3px solid #${r.teamColor}`, paddingLeft: 8 } : undefined}>{r.team}</td>
              <td>{r.gridPosition ?? "—"}</td>
              <td>{r.laps}</td>
              <td>{r.status}</td>
              <td>{r.points}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── Top-3 cards (podium / front-row / fastest) ───────────────────────────────

function TopThreeCards({ results, session }: { results: (RaceResult | QualifyingResult | PracticeResult)[]; session: string }) {
  const top3 = results.slice(0, 3);
  if (!top3.length) return null;
  const labels = isQualifyingSession(session)
    ? ["POLE", "FRONT ROW", "P3"]
    : isPracticeSession(session)
    ? ["FASTEST", "P2", "P3"]
    : ["WINNER", "P2", "P3"];

  return (
    <div className="podium">
      {top3.map((r, i) => {
        const tc = r.teamColor ? `#${r.teamColor}` : "var(--border)";
        const time = isQualifyingSession(session)
          ? fmtLapTime((r as QualifyingResult).q3 ?? (r as QualifyingResult).q1)
          : isPracticeSession(session)
          ? fmtLapTime((r as PracticeResult).bestLapTime)
          : null;
        return (
          <div key={r.driverCode} className="podium-spot" style={{ borderLeftColor: tc }}>
            <div className="podium-position">{labels[i]}</div>
            <div className="podium-driver">{r.fullName}</div>
            <div className="podium-team">{r.team}</div>
            {time && <div className="podium-time">{time}</div>}
          </div>
        );
      })}
    </div>
  );
}

export default function RaceDetail() {
  const { year } = useSeason();
  const { round } = useParams<{ round: string }>();
  const roundNumber = Number(round);
  const { session, setSession } = useSessionParam();

  const results = useSessionResults(year, roundNumber, session);
  const schedule = useSchedule(year);

  const event = schedule.data?.find((e) => e.round === roundNumber);
  const raceName = event?.name ?? `Round ${round}`;
  const raceLocation = event ? `${event.location} · ${event.country}` : "";
  const sessions = event?.sessions ?? [];

  const sessionLabel =
    session === "R" ? "" :
    session === "S" ? " — Sprint" :
    session === "Q" ? " — Qualifying" :
    session === "SQ" ? " — Sprint Qualifying" :
    ` — ${session}`;

  const isQual = isQualifyingSession(session);
  const isFP = isPracticeSession(session);

  return (
    <div className="race-detail">
      <Link to="/" className="page-back">← {year} Season</Link>

      <div className="page-title">
        {raceName}
        {sessionLabel && <span className="page-title-session">{sessionLabel}</span>}
      </div>
      <div className="page-sub">
        {year} · R{String(roundNumber).padStart(2, "0")}
        {raceLocation && ` · ${raceLocation}`}
      </div>

      {sessions.length > 0 && (
        <SessionPicker sessions={sessions} current={session} onChange={setSession} />
      )}

      <RaceTabNav round={round} year={year} />

      {results.isLoading && <div className="panel-loading">Loading results…</div>}
      {results.isError && <div className="error">Failed to load results.</div>}

      {results.data && results.data.length > 0 && (
        <TopThreeCards results={results.data} session={session} />
      )}

      {results.data && isQual && (
        <QualifyingTable results={results.data as QualifyingResult[]} sessionKey={session} />
      )}

      {results.data && isFP && (
        <PracticeTable results={results.data as PracticeResult[]} />
      )}

      {results.data && !isQual && !isFP && (
        <RaceTable results={results.data as RaceResult[]} />
      )}
    </div>
  );
}
