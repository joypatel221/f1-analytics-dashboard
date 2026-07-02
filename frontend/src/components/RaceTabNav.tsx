import { Link, useLocation, useSearchParams } from "react-router-dom";
import { TELEMETRY_START_YEAR } from "../api/client";
import { hasStrategy } from "../hooks/useSessionParam";

interface Props {
  round: string | undefined;
  year: number;
}

export default function RaceTabNav({ round, year }: Props) {
  const location = useLocation();
  const [params] = useSearchParams();
  const session = params.get("session") ?? "R";
  const qs = `?session=${session}`;

  const base = `/races/${round}`;
  const telemetryOk = year >= TELEMETRY_START_YEAR;
  const strategyOk = telemetryOk && hasStrategy(session);

  function cls(path: string) {
    const isActive =
      path === base ? location.pathname === base : location.pathname.startsWith(path);
    return `tab-link ${isActive ? "tab-link-active" : ""}`;
  }

  return (
    <nav className="tab-nav">
      <Link to={`${base}${qs}`} className={cls(base)}>
        Results
      </Link>
      {telemetryOk ? (
        <>
          <Link to={`${base}/laps${qs}`} className={cls(`${base}/laps`)}>
            Lap Times
          </Link>
          <Link to={`${base}/telemetry${qs}`} className={cls(`${base}/telemetry`)}>
            Telemetry
          </Link>
          {strategyOk ? (
            <Link to={`${base}/strategy${qs}`} className={cls(`${base}/strategy`)}>
              Tire Strategy
            </Link>
          ) : (
            <span className="tab-link tab-link-disabled">Tire Strategy</span>
          )}
        </>
      ) : (
        <>
          <span className="tab-link tab-link-disabled">Lap Times</span>
          <span className="tab-link tab-link-disabled">Telemetry</span>
          <span className="tab-link tab-link-disabled">Tire Strategy</span>
        </>
      )}
    </nav>
  );
}
