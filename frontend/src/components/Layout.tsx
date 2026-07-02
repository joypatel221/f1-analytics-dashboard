import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useSeason } from "../context/SeasonContext";

const FIRST_SEASON = 1950;
const LAST_SEASON = 2026;
const YEARS = Array.from({ length: LAST_SEASON - FIRST_SEASON + 1 }, (_, i) => LAST_SEASON - i);

export default function Layout() {
  const { year, setYear } = useSeason();
  const location = useLocation();
  const isLivePage = location.pathname === "/live";

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-left">
          <NavLink to="/" className="app-title" end>
            F1 ANALYTICS
          </NavLink>
          <nav className="app-nav">
            <NavLink
              to="/"
              end
              className={({ isActive }) => `nav-link ${isActive ? "nav-link-active" : ""}`}
            >
              SEASON
            </NavLink>
            <NavLink
              to="/live"
              className={({ isActive }) =>
                `nav-link nav-link-live ${isActive ? "nav-link-live-active" : ""}`
              }
            >
              ● LIVE
            </NavLink>
          </nav>
        </div>
        {!isLivePage && (
          <label className="year-picker">
            <span className="year-picker-label">SEASON</span>
            <select value={year} onChange={(e) => setYear(Number(e.target.value))}>
              {YEARS.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </label>
        )}
      </header>
      <main className={isLivePage ? "app-content-live" : "app-content"}>
        <Outlet />
      </main>
    </div>
  );
}
