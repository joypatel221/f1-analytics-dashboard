import { useSearchParams } from "react-router-dom";

export const SESSION_LABELS: Record<string, string> = {
  R:   "Race",
  Q:   "Qualifying",
  FP1: "FP 1",
  FP2: "FP 2",
  FP3: "FP 3",
  S:   "Sprint",
  SQ:  "Sprint Qualifying",
};

export const SESSIONS_BY_FORMAT: Record<string, string[]> = {
  conventional:    ["FP1", "FP2", "FP3", "Q", "R"],
  sprint_shootout: ["FP1", "SQ", "S", "Q", "R"],
  sprint:          ["FP1", "SQ", "S", "Q", "R"],
};

export function isQualifyingSession(session: string) {
  return session === "Q" || session === "SQ";
}

export function isPracticeSession(session: string) {
  return session.startsWith("FP");
}

export function isRaceSession(session: string) {
  return session === "R" || session === "S";
}

export function hasStrategy(session: string) {
  return isRaceSession(session);
}

export function useSessionParam() {
  const [params, setParams] = useSearchParams();
  const session = params.get("session") ?? "R";

  function setSession(s: string) {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("session", s);
      return next;
    });
  }

  return { session, setSession };
}
