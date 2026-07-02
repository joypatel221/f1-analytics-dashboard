import { createContext, useContext, useState, type ReactNode } from "react";

const DEFAULT_YEAR = 2026;

interface SeasonContextValue {
  year: number;
  setYear: (year: number) => void;
}

const SeasonContext = createContext<SeasonContextValue | null>(null);

export function SeasonProvider({ children }: { children: ReactNode }) {
  const [year, setYear] = useState(DEFAULT_YEAR);
  return <SeasonContext.Provider value={{ year, setYear }}>{children}</SeasonContext.Provider>;
}

export function useSeason() {
  const ctx = useContext(SeasonContext);
  if (!ctx) throw new Error("useSeason must be used within a SeasonProvider");
  return ctx;
}
