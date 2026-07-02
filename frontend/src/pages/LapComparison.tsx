import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useLaps } from "../api/client";
import Plot from "../components/Plot";
import RaceTabNav from "../components/RaceTabNav";
import { useSeason } from "../context/SeasonContext";
import { useSessionParam, SESSION_LABELS } from "../hooks/useSessionParam";

const PALETTE = [
  "#e8002d", "#3bb3ff", "#f9a825", "#43b02a", "#c77dff",
  "#ff6b35", "#00bcd4", "#ff80ab", "#69f0ae", "#ff6e40",
];

const DARK_LAYOUT = {
  paper_bgcolor: "transparent",
  plot_bgcolor: "#0a0b0f",
  font: { color: "#b8bac8", family: "system-ui, 'Segoe UI', sans-serif", size: 11 },
  margin: { t: 12, b: 48, l: 60, r: 16 },
  legend: {
    bgcolor: "rgba(19,20,26,0.9)",
    bordercolor: "#252730",
    borderwidth: 1,
  },
  xaxis: {
    gridcolor: "#252730",
    linecolor: "#252730",
    zerolinecolor: "#252730",
    title: { text: "Lap" },
  },
  yaxis: {
    gridcolor: "#252730",
    linecolor: "#252730",
    zerolinecolor: "#252730",
    title: { text: "Lap Time (s)" },
    autorange: "reversed" as const,
  },
  hoverlabel: { bgcolor: "#13141a", bordercolor: "#252730", font: { color: "#e8eaf4" } },
  autosize: true,
  height: 520,
};

export default function LapComparison() {
  const { year } = useSeason();
  const { round } = useParams<{ round: string }>();
  const roundNumber = Number(round);
  const { session } = useSessionParam();
  const laps = useLaps(year, roundNumber, session);
  const [selectedDrivers, setSelectedDrivers] = useState<string[]>([]);

  const allDrivers = useMemo(
    () => (laps.data ? Array.from(new Set(laps.data.map((l) => l.driver))).sort() : []),
    [laps.data],
  );

  const activeDrivers = selectedDrivers.length > 0 ? selectedDrivers : allDrivers.slice(0, 3);

  const traces = useMemo(() => {
    if (!laps.data) return [];
    return activeDrivers.map((driver, i) => {
      const driverLaps = laps.data!.filter(
        (l) => l.driver === driver && l.lapTimeSeconds != null && l.isAccurate,
      );
      return {
        x: driverLaps.map((l) => l.lapNumber),
        y: driverLaps.map((l) => l.lapTimeSeconds),
        type: "scatter" as const,
        mode: "lines+markers" as const,
        name: driver,
        line: { color: PALETTE[i % PALETTE.length], width: 1.5 },
        marker: { color: PALETTE[i % PALETTE.length], size: 4 },
        hovertemplate: "%{fullData.name} Lap %{x}: %{y:.3f}s<extra></extra>",
      };
    });
  }, [laps.data, activeDrivers]);

  function toggleDriver(driver: string) {
    setSelectedDrivers((prev) =>
      prev.includes(driver) ? prev.filter((d) => d !== driver) : [...prev, driver],
    );
  }

  return (
    <div className="chart-page">
      <Link to="/" className="page-back">
        ← {year} Season
      </Link>
      <RaceTabNav round={round} year={year} />
      <div className="page-title">Lap Time Comparison — {SESSION_LABELS[session] ?? session}</div>
      <div className="page-sub">Accurate laps only · y-axis reversed (lower = faster)</div>

      {laps.isLoading && <div className="panel-loading">Loading…</div>}
      {laps.isError && <div className="error">Failed to load lap data.</div>}

      {allDrivers.length > 0 && (
        <div className="chart-controls">
          <div className="control-group">
            <span className="control-label">Drivers</span>
            <div className="driver-toggle-group">
              {allDrivers.map((d, i) => (
                <button
                  key={d}
                  className={`driver-toggle ${activeDrivers.includes(d) ? "active" : ""}`}
                  style={
                    activeDrivers.includes(d)
                      ? { borderColor: PALETTE[i % PALETTE.length], color: PALETTE[i % PALETTE.length] }
                      : {}
                  }
                  onClick={() => toggleDriver(d)}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {traces.length > 0 && (
        <div className="chart-wrap">
          <Plot
            data={traces}
            layout={DARK_LAYOUT as Parameters<typeof Plot>[0]["layout"]}
            config={{ displayModeBar: false, responsive: true }}
            useResizeHandler
            style={{ width: "100%" }}
          />
        </div>
      )}
    </div>
  );
}
