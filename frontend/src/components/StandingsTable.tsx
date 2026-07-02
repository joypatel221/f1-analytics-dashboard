import type { ConstructorStanding, DriverStanding } from "../api/types";

export function DriverStandingsTable({ standings }: { standings: DriverStanding[] }) {
  const maxPts = standings[0]?.points ?? 1;
  return (
    <div className="standings-list">
      {standings.map((s) => {
        const posClass = s.position === 1 ? "p1" : s.position === 2 ? "p2" : s.position === 3 ? "p3" : "";
        return (
          <div key={s.driverId} className="standings-row">
            <span className={`srow-pos ${posClass}`}>{s.position}</span>
            <div className="srow-info">
              <span className="srow-name">
                {s.givenName} {s.familyName}
              </span>
              {s.driverCode && <span className="srow-code">{s.driverCode}</span>}
            </div>
            <span className="srow-team">{s.constructorNames.join(" / ")}</span>
            <div className="srow-pts-wrap">
              <span className="srow-pts">{s.points}</span>
              <div
                className="srow-bar"
                style={{ width: `${Math.max(2, (s.points / maxPts) * 64)}px` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function ConstructorStandingsTable({ standings }: { standings: ConstructorStanding[] }) {
  const maxPts = standings[0]?.points ?? 1;
  return (
    <div className="standings-list">
      {standings.map((s) => {
        const posClass = s.position === 1 ? "p1" : s.position === 2 ? "p2" : s.position === 3 ? "p3" : "";
        return (
          <div key={s.constructorId} className="standings-row">
            <span className={`srow-pos ${posClass}`}>{s.position}</span>
            <div className="srow-info">
              <span className="srow-name">{s.constructorName}</span>
            </div>
            <span className="srow-wins">{s.wins}W</span>
            <div className="srow-pts-wrap">
              <span className="srow-pts">{s.points}</span>
              <div
                className="srow-bar"
                style={{ width: `${Math.max(2, (s.points / maxPts) * 64)}px` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
