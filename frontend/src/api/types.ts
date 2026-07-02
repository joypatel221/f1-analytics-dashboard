export interface SessionInfo {
  key: string;
  label: string;
}

export interface ScheduleEvent {
  round: number;
  name: string;
  country: string;
  location: string;
  date: string;
  format: string;
  sessions: SessionInfo[];
}

export interface DriverStanding {
  position: number;
  points: number;
  wins: number;
  driverCode: string;
  driverId: string;
  givenName: string;
  familyName: string;
  constructorNames: string[];
}

export interface ConstructorStanding {
  position: number;
  points: number;
  wins: number;
  constructorId: string;
  constructorName: string;
}

// Race / Sprint result
export interface RaceResult {
  sessionType: "race";
  position: number | null;
  classifiedPosition: string;
  gridPosition: number | null;
  driverCode: string;
  fullName: string;
  team: string;
  teamColor: string | null;
  status: string;
  points: number;
  laps: number;
}

// Qualifying / Sprint Qualifying result
export interface QualifyingResult {
  sessionType: "qualifying";
  position: number | null;
  classifiedPosition: string;
  driverCode: string;
  fullName: string;
  team: string;
  teamColor: string | null;
  q1: number | null;  // seconds
  q2: number | null;
  q3: number | null;
}

// Practice result (best lap)
export interface PracticeResult {
  sessionType: "practice";
  position: number;
  driverCode: string;
  fullName: string;
  team: string;
  teamColor: string | null;
  bestLapTime: number | null;  // seconds
  gapToLeader: number;
  lapNumber: number | null;
  compound: string | null;
}

export type SessionResult = RaceResult | QualifyingResult | PracticeResult;

export interface Lap {
  driver: string;
  lapNumber: number;
  lapTimeSeconds: number | null;
  stint: number | null;
  compound: string | null;
  tyreLife: number | null;
  isAccurate: boolean;
}

export interface Stint {
  driver: string;
  stint: number;
  compound: string;
  startLap: number;
  endLap: number;
  lapCount: number;
}

export interface TelemetryPoint {
  distance: number;
  speed: number;
  throttle: number;
  brake: boolean;
  gear: number | null;
  rpm: number | null;
  drs: number;
}

export type TelemetryResponse = Record<string, TelemetryPoint[]>;
