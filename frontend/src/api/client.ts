import { useQuery } from "@tanstack/react-query";
import type {
  ConstructorStanding,
  DriverStanding,
  Lap,
  SessionResult,
  ScheduleEvent,
  Stint,
  TelemetryResponse,
} from "./types";

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000";

async function getJSON<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail ?? `Request to ${path} failed with ${res.status}`);
  }
  return res.json();
}

export const TELEMETRY_START_YEAR = 2018;

export function useSchedule(year: number) {
  return useQuery({
    queryKey: ["schedule", year],
    queryFn: () => getJSON<ScheduleEvent[]>(`/api/seasons/${year}/schedule`),
    staleTime: 30 * 60 * 1000,
    refetchInterval: 30 * 60 * 1000,
  });
}

export function useDriverStandings(year: number) {
  return useQuery({
    queryKey: ["driverStandings", year],
    queryFn: () => getJSON<DriverStanding[]>(`/api/seasons/${year}/standings/drivers`),
    staleTime: 5 * 60 * 1000,
    refetchInterval: 5 * 60 * 1000,
  });
}

export function useConstructorStandings(year: number) {
  return useQuery({
    queryKey: ["constructorStandings", year],
    queryFn: () => getJSON<ConstructorStanding[]>(`/api/seasons/${year}/standings/constructors`),
    staleTime: 5 * 60 * 1000,
    refetchInterval: 5 * 60 * 1000,
  });
}

export function useSessionResults(year: number, round: number, session: string = "R") {
  return useQuery({
    queryKey: ["results", year, round, session],
    queryFn: () =>
      getJSON<SessionResult[]>(
        `/api/seasons/${year}/races/${round}/results?session=${session}`,
      ),
  });
}

// Keep the old name as an alias for places that still expect RaceResult[]
export const useRaceResults = useSessionResults;

export function useLaps(year: number, round: number, session: string = "R") {
  return useQuery({
    queryKey: ["laps", year, round, session],
    queryFn: () =>
      getJSON<Lap[]>(`/api/seasons/${year}/races/${round}/laps?session=${session}`),
    enabled: year >= TELEMETRY_START_YEAR,
  });
}

export function useStrategy(year: number, round: number, session: string = "R") {
  return useQuery({
    queryKey: ["strategy", year, round, session],
    queryFn: () =>
      getJSON<Stint[]>(`/api/seasons/${year}/races/${round}/strategy?session=${session}`),
    enabled: year >= TELEMETRY_START_YEAR,
  });
}

export function useTelemetry(
  year: number,
  round: number,
  drivers: string[],
  lap: string = "fastest",
  session: string = "R",
) {
  return useQuery({
    queryKey: ["telemetry", year, round, drivers, lap, session],
    queryFn: () =>
      getJSON<TelemetryResponse>(
        `/api/seasons/${year}/races/${round}/telemetry?drivers=${drivers.join(",")}&lap=${lap}&session=${session}`,
      ),
    enabled: year >= TELEMETRY_START_YEAR && drivers.length > 0,
  });
}
