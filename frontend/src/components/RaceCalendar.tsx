import { Link } from "react-router-dom";
import type { ScheduleEvent } from "../api/types";

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function RaceCalendar({ events }: { events: ScheduleEvent[] }) {
  const now = Date.now();

  // find the next upcoming race index
  const nextIdx = events.findIndex((e) => new Date(e.date).getTime() >= now);

  return (
    <div className="cal-list">
      {events.map((e, idx) => {
        const eventTime = new Date(e.date).getTime();
        const isPast = eventTime < now;
        const isNext = idx === nextIdx;

        let rowClass = "cal-row";
        if (isPast) rowClass += " past";
        else if (isNext) rowClass += " next-race";

        let dotClass = "cal-dot";
        if (isPast) dotClass += " done";
        else if (isNext) dotClass += " upcoming-next";

        return (
          <Link key={e.round} to={`/races/${e.round}`} className={rowClass}>
            <span className={dotClass} />
            <span className="cal-round">R{String(e.round).padStart(2, "0")}</span>
            <span className="cal-name">{e.name}</span>
            <span className="cal-location">
              {e.location} · {e.country}
            </span>
            <span className="cal-date">{formatDate(e.date)}</span>
          </Link>
        );
      })}
    </div>
  );
}
