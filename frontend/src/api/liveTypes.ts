export interface OpenF1Session {
  session_key: number;
  session_name: string;
  session_type: string;
  circuit_short_name: string;
  circuit_key: number;
  country_name: string;
  country_code: string;
  location: string;
  year: number;
  date_start: string;
  date_end: string | null;
  gmt_offset: string;
}

export interface OpenF1Driver {
  driver_number: number;
  name_acronym: string;
  full_name: string;
  team_name: string;
  team_colour: string;
  headshot_url?: string | null;
}

export interface OpenF1Interval {
  driver_number: number;
  gap_to_leader: number | null;
  interval: number | null;
  date: string;
}

export interface OpenF1Lap {
  driver_number: number;
  lap_number: number;
  lap_duration: number | null;
  duration_sector_1: number | null;
  duration_sector_2: number | null;
  duration_sector_3: number | null;
  is_pit_out_lap: boolean;
  date_start: string;
}

export interface OpenF1Stint {
  driver_number: number;
  stint_number: number;
  compound: string;
  lap_start: number;
  lap_end: number | null;
  tyre_age_at_start: number;
}

export interface OpenF1Pit {
  driver_number: number;
  lap_number: number;
  pit_duration: number;
  date: string;
}

export interface OpenF1Weather {
  air_temperature: number;
  track_temperature: number;
  wind_speed: number;
  wind_direction: number;
  humidity: number;
  rainfall: number;
  pressure: number;
  date: string;
}

export interface OpenF1RaceControl {
  category: string;
  date: string;
  flag: string | null;
  lap_number: number | null;
  message: string;
  scope: string | null;
}

export interface LiveState {
  session: OpenF1Session | null;
  drivers: OpenF1Driver[];
  intervals: OpenF1Interval[];
  laps: OpenF1Lap[];
  stints: OpenF1Stint[];
  pit: OpenF1Pit[];
  weather: OpenF1Weather[];
  raceControl: OpenF1RaceControl[];
}
