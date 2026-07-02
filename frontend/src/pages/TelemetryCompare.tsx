import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useLaps, useTelemetry } from "../api/client";
import Plot from "../components/Plot";
import RaceTabNav from "../components/RaceTabNav";
import { useSeason } from "../context/SeasonContext";
import { useSessionParam, SESSION_LABELS } from "../hooks/useSessionParam";

const PALETTE = ["#e8002d", "#3bb3ff", "#f9a825", "#43b02a", "#c77dff", "#ff6b35"];

const DARK_BASE = {
  paper_bgcolor: "transparent",
  plot_bgcolor: "#0a0b0f",
  font: { color: "#b8bac8", family: "system-ui, 'Segoe UI', sans-serif", size: 10 },
  margin: { t: 10, b: 32, l: 52, r: 10 },
  legend: {
    bgcolor: "rgba(19,20,26,0.9)",
    bordercolor: "#252730",
    borderwidth: 1,
    x: 0.01,
    y: 0.99,
    xanchor: "left" as const,
    yanchor: "top" as const,
    font: { size: 11 },
  },
  hoverlabel: { bgcolor: "#13141a", bordercolor: "#252730", font: { color: "#e8eaf4" } },
};

const AXIS_STYLE = {
  gridcolor: "#252730",
  linecolor: "#252730",
  zerolinecolor: "#252730",
  tickfont: { size: 10 },
  titlefont: { size: 10 },
};

export default function TelemetryCompare() {
  const { year } = useSeason();
  const { round } = useParams<{ round: string }>();
  const roundNumber = Number(round);
  const { session } = useSessionParam();
  const laps = useLaps(year, roundNumber, session);

  const allDrivers = useMemo(
    () => (laps.data ? Array.from(new Set(laps.data.map((l) => l.driver))).sort() : []),
    [laps.data],
  );

  const [driverA, setDriverA] = useState<string>("");
  const [driverB, setDriverB] = useState<string>("");

  const a = driverA || allDrivers[0] || "";
  const b = driverB || allDrivers[1] || "";
  const drivers = [a, b].filter(Boolean);

  const telemetry = useTelemetry(year, roundNumber, drivers, "fastest", session);

  const allTraces = useMemo(() => {
    if (!telemetry.data) return [];
    const traces: object[] = [];

    drivers.forEach((d, i) => {
      const pts = telemetry.data![d] ?? [];
      const color = PALETTE[i];
      const dist = pts.map((p) => p.distance);

      // Speed trace
      traces.push({
        x: dist,
        y: pts.map((p) => p.speed),
        type: "scatter",
        mode: "lines",
        name: d,
        line: { color, width: 1.5 },
        xaxis: "x",
        yaxis: "y",
      });

      // DRS overlay — bright cyan segments where DRS is open (drs >= 10)
      const drsSegX: (number | null)[] = [];
      const drsSegY: (number | null)[] = [];
      pts.forEach((p, j) => {
        if (p.drs >= 10) {
          drsSegX.push(p.distance);
          drsSegY.push(p.speed);
          // Break segment if next point has DRS off
          if (j < pts.length - 1 && pts[j + 1].drs < 10) {
            drsSegX.push(null);
            drsSegY.push(null);
          }
        }
      });
      if (drsSegX.length > 0) {
        traces.push({
          x: drsSegX,
          y: drsSegY,
          type: "scatter",
          mode: "lines",
          name: `${d} DRS`,
          line: { color: "#00e5a0", width: 3 },
          showlegend: i === 0,
          legendgroup: "drs",
          legendgrouptitle: i === 0 ? { text: "" } : undefined,
          xaxis: "x",
          yaxis: "y",
        });
      }

      // Throttle
      traces.push({
        x: dist,
        y: pts.map((p) => p.throttle),
        type: "scatter",
        mode: "lines",
        name: d,
        line: { color, width: 1.5 },
        showlegend: false,
        xaxis: "x2",
        yaxis: "y2",
      });

      // Gear (stepped)
      traces.push({
        x: dist,
        y: pts.map((p) => p.gear),
        type: "scatter",
        mode: "lines",
        name: d,
        line: { color, width: 1.5, shape: "hv" as const },
        showlegend: false,
        xaxis: "x3",
        yaxis: "y3",
      });

      // RPM
      traces.push({
        x: dist,
        y: pts.map((p) => p.rpm),
        type: "scatter",
        mode: "lines",
        name: d,
        line: { color, width: 1.5 },
        showlegend: false,
        xaxis: "x4",
        yaxis: "y4",
      });

      // Brake (filled binary area)
      traces.push({
        x: dist,
        y: pts.map((p) => (p.brake ? 100 : 0)),
        type: "scatter",
        mode: "lines",
        name: d,
        line: { color, width: 1, shape: "hv" as const },
        fill: "tozeroy" as const,
        fillcolor: `${color}28`,
        showlegend: false,
        xaxis: "x5",
        yaxis: "y5",
      });
    });

    return traces;
  }, [telemetry.data, drivers]);

  const layout = {
    ...DARK_BASE,
    height: 900,
    grid: { rows: 5, columns: 1, pattern: "independent" as const },
    // Speed + DRS
    yaxis: { ...AXIS_STYLE, title: { text: "km/h" }, domain: [0.81, 1.0] },
    xaxis: { ...AXIS_STYLE, visible: false },
    // Throttle
    yaxis2: { ...AXIS_STYLE, title: { text: "Throttle %" }, domain: [0.62, 0.78] },
    xaxis2: { ...AXIS_STYLE, visible: false },
    // Gear
    yaxis3: { ...AXIS_STYLE, title: { text: "Gear" }, domain: [0.43, 0.59], dtick: 1 },
    xaxis3: { ...AXIS_STYLE, visible: false },
    // RPM
    yaxis4: { ...AXIS_STYLE, title: { text: "RPM" }, domain: [0.22, 0.40] },
    xaxis4: { ...AXIS_STYLE, visible: false },
    // Brake
    yaxis5: {
      ...AXIS_STYLE,
      title: { text: "Brake" },
      domain: [0.0, 0.18],
      range: [0, 100],
      showticklabels: false,
    },
    xaxis5: { ...AXIS_STYLE, title: { text: "Distance (m)" } },
  };

  return (
    <div className="chart-page">
      <Link to="/" className="page-back">
        ← {year} Season
      </Link>
      <RaceTabNav round={round} year={year} />
      <div className="page-title">Telemetry — {SESSION_LABELS[session] ?? session} · Fastest Lap</div>
      <div className="page-sub">Speed · Throttle · Gear · RPM · Brake  ·  DRS shown in cyan on speed trace</div>

      {allDrivers.length > 0 && (
        <div className="chart-controls">
          <div className="control-group">
            <span className="control-label">Driver A</span>
            <select className="control-select" value={a} onChange={(e) => setDriverA(e.target.value)}>
              {allDrivers.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div className="control-group">
            <span className="control-label">Driver B</span>
            <select className="control-select" value={b} onChange={(e) => setDriverB(e.target.value)}>
              {allDrivers.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {laps.isLoading && <div className="panel-loading">Loading lap data…</div>}
      {telemetry.isLoading && <div className="panel-loading">Loading telemetry…</div>}
      {telemetry.isError && <div className="error">Failed to load telemetry data.</div>}

      {allTraces.length > 0 && (
        <div className="chart-wrap">
          <Plot
            data={allTraces as Parameters<typeof Plot>[0]["data"]}
            layout={layout as Parameters<typeof Plot>[0]["layout"]}
            config={{ displayModeBar: false, responsive: true }}
            useResizeHandler
            style={{ width: "100%" }}
          />
        </div>
      )}
    </div>
  );
}
