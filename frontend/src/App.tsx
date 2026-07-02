import { Route, Routes } from "react-router-dom";
import "./App.css";
import Layout from "./components/Layout";
import { SeasonProvider } from "./context/SeasonContext";
import SeasonOverview from "./pages/SeasonOverview";
import RaceDetail from "./pages/RaceDetail";
import LapComparison from "./pages/LapComparison";
import TelemetryCompare from "./pages/TelemetryCompare";
import TireStrategy from "./pages/TireStrategy";
import LiveDashboard from "./pages/LiveDashboard";

function App() {
  return (
    <SeasonProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/live" element={<LiveDashboard />} />
          <Route path="/" element={<SeasonOverview />} />
          <Route path="/races/:round" element={<RaceDetail />} />
          <Route path="/races/:round/laps" element={<LapComparison />} />
          <Route path="/races/:round/telemetry" element={<TelemetryCompare />} />
          <Route path="/races/:round/strategy" element={<TireStrategy />} />
        </Route>
      </Routes>
    </SeasonProvider>
  );
}

export default App;
