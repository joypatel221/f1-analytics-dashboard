import { useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { useStrategy } from "../api/client";
import Plot from "../components/Plot";
import RaceTabNav from "../components/RaceTabNav";
import { useSeason } from "../context/SeasonContext";
import { useSessionParam, SESSION_LABELS } from "../hooks/useSessionParam";

const COMPOUND_COLORS: Record<string, string> = {
  SOFT: "#e8002d",
  MEDIUM: "#f5c518",
  HARD: "#e0e0e0",
  INTERMEDIATE: "#43b02a",
  WET: "#3bb3ff",
};

const DARK_LAYOUT_BASE = {
  paper_bgcolor: "transparent",
  plot_bgcolor: "#0a0b0f",
  font: { color: "#b8bac8", family: "system-ui, 'Segoe UI', sans-serif", size: 11 },
  legend: {
    bgcolor: "rgba(19,20,26,0.9)",
    bordercolor: "#252730",
    borderwidth: 1,
    orientation: "h" as const,
    x: 0,
    y: 1.04,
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
    title: { text: "Driver" },
  },
  hoverlabel: { bgcolor: "#13141a", bordercolor: "#252730", font: { color: "#e8eaf4" } },
  barmode: "stack" as const,
  margin: { t: 48, b: 48, l: 64, r: 16 },
};

export default function TireStrategy() {
  const { year } = useSeason();
  const { round } = useParams<{ round: string }>();
  const roundNumber = Number(round);
  const { session } = useSessionParam();
  const strategy = useStrategy(year, roundNumber, session);

  const drivers = useMemo(() => {
    if (!strategy.data) return [];
    const seen = new Set<string>();
    const order: string[] = [];
    for (const s of strategy.data) {
      if (!seen.has(s.driver)) {
        seen.add(s.driver);
        order.push(s.driver);
      }
    }
    return order.reverse();
  }, [strategy.data]);

  const compounds = useMemo(
    () => (strategy.data ? Array.from(new Set(strategy.data.map((s) => s.compound))) : []),
    [strategy.data],
  );

  const traces = compounds.map((compound) => {
    const stints = (strategy.data ?? []).filter((s) => s.compound === compound);
    return {
      type: "bar" as const,
      orientation: "h" as const,
      name: compound,
      x: stints.map((s) => s.lapCount),
      y: stints.map((s) => s.driver),
      base: stints.map((s) => s.startLap - 1),
      marker: {
        color: COMPOUND_COLORS[compound] ?? "#666",
        line: { color: "#0a0b0f", width: 0.5 },
      },
      hovertemplate: "%{y}: laps %{base}–%{x}<extra>%{fullData.name}</extra>",
    };
  });

  const chartHeight = Math.max(420, drivers.length * 32 + 100);

  return (
    <div className="chart-page">
      <Link to="/" className="page-back">
        ← {year} Season
      </Link>
      <RaceTabNav round={round} year={year} />
      <div className="page-title">Tire Strategy — {SESSION_LABELS[session] ?? session}</div>
      <div className="page-sub">Stint length by compound per driver</div>

      {strategy.isLoading && <div className="panel-loading">Loading…</div>}
      {strategy.isError && <div className="error">Failed to load strategy data.</div>}

      {strategy.data && (
        <div className="chart-wrap">
          <Plot
            data={traces}
            layout={{
              ...DARK_LAYOUT_BASE,
              height: chartHeight,
              yaxis: {
                ...DARK_LAYOUT_BASE.yaxis,
                categoryorder: "array",
                categoryarray: drivers,
              },
            } as Parameters<typeof Plot>[0]["layout"]}
            config={{ displayModeBar: false, responsive: true }}
            useResizeHandler
            style={{ width: "100%" }}
          />
        </div>
      )}
    </div>
  );
}
