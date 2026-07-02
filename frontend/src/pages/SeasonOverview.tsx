import { useConstructorStandings, useDriverStandings, useSchedule } from "../api/client";
import RaceCalendar from "../components/RaceCalendar";
import { ConstructorStandingsTable, DriverStandingsTable } from "../components/StandingsTable";
import { useSeason } from "../context/SeasonContext";

export default function SeasonOverview() {
  const { year } = useSeason();
  const schedule = useSchedule(year);
  const driverStandings = useDriverStandings(year);
  const constructorStandings = useConstructorStandings(year);

  return (
    <div className="season-overview">
      <div className="season-header">
        <div className="season-title">{year} Season</div>
        <div className="season-refresh-note">standings refresh every 5 min</div>
      </div>

      <div className="standings-grid">
        <div className="panel">
          <div className="panel-header">Driver Standings</div>
          {driverStandings.isLoading && <div className="panel-loading">Loading…</div>}
          {driverStandings.isError && <div className="panel-loading error">Failed to load.</div>}
          {driverStandings.data && <DriverStandingsTable standings={driverStandings.data} />}
        </div>
        <div className="panel">
          <div className="panel-header">Constructor Standings</div>
          {constructorStandings.isLoading && <div className="panel-loading">Loading…</div>}
          {constructorStandings.isError && <div className="panel-loading error">Failed to load.</div>}
          {constructorStandings.data && (
            <ConstructorStandingsTable standings={constructorStandings.data} />
          )}
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">Race Calendar</div>
        {schedule.isLoading && <div className="panel-loading">Loading…</div>}
        {schedule.isError && <div className="panel-loading error">Failed to load.</div>}
        {schedule.data && <RaceCalendar events={schedule.data} />}
      </div>
    </div>
  );
}
