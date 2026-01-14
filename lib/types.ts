// OpenF1 API Type Definitions

export interface Meeting {
  meeting_key: number;
  meeting_name: string;
  meeting_official_name: string;
  circuit_key: number;
  circuit_short_name: string;
  circuit_image?: string;
  circuit_type?: string;
  country_key: number;
  country_code: string;
  country_name: string;
  country_flag?: string;
  date_start: string;
  date_end: string;
  gmt_offset: string;
  location: string;
  year: number;
}

export interface Session {
  session_key: number;
  session_name: string;
  session_type: string;
  meeting_key: number;
  circuit_key: number;
  circuit_short_name: string;
  country_code: string;
  country_key: number;
  country_name: string;
  date_start: string;
  date_end: string;
  gmt_offset: string;
  location: string;
  year: number;
}

export interface Driver {
  driver_number: number;
  broadcast_name: string;
  full_name: string;
  first_name: string;
  last_name: string;
  name_acronym: string;
  team_name: string;
  team_colour: string;
  country_code: string;
  headshot_url?: string;
  meeting_key: number;
  session_key: number;
}

export interface SessionResult {
  driver_number: number;
  position: number;
  gap_to_leader: number | null;
  duration?: number;
  number_of_laps: number;
  dnf: boolean;
  dns: boolean;
  dsq: boolean;
  meeting_key: number;
  session_key: number;
}

export interface Lap {
  driver_number: number;
  lap_number: number;
  lap_duration: number | null;
  duration_sector_1: number | null;
  duration_sector_2: number | null;
  duration_sector_3: number | null;
  i1_speed: number | null;
  i2_speed: number | null;
  st_speed: number | null;
  is_pit_out_lap: boolean;
  date_start: string;
  meeting_key: number;
  session_key: number;
  segments_sector_1?: number[];
  segments_sector_2?: number[];
  segments_sector_3?: number[];
}

export interface Pit {
  driver_number: number;
  lap_number: number;
  stop_duration: number;
  pit_duration: number;
  lane_duration: number;
  date: string;
  meeting_key: number;
  session_key: number;
}

export interface Position {
  driver_number: number;
  position: number;
  date: string;
  meeting_key: number;
  session_key: number;
}

export interface Interval {
  driver_number: number;
  interval: number | null;
  gap_to_leader: number | null;
  date: string;
  meeting_key: number;
  session_key: number;
}

export interface RaceControl {
  category: string;
  flag?: string;
  scope?: string;
  sector?: number | null;
  message: string;
  driver_number?: number;
  lap_number?: number;
  date: string;
  meeting_key: number;
  session_key: number;
}

export interface Stint {
  driver_number: number;
  stint_number: number;
  compound: string;
  lap_start: number;
  lap_end: number;
  tyre_age_at_start: number;
  meeting_key: number;
  session_key: number;
}

export interface Weather {
  air_temperature: number;
  track_temperature: number;
  humidity: number;
  pressure: number;
  rainfall: number;
  wind_direction: number;
  wind_speed: number;
  date: string;
  meeting_key: number;
  session_key: number;
}

// Why-Analysis Engine Types
export type QuestionType = 'win' | 'position' | 'overtake' | 'loss' | 'general';

export interface WhyQuery {
  driver: string;
  driverNumber?: number;
  question: QuestionType;
  targetPosition?: number;
  sessionKey: number;
}

export type FactorType = 
  | 'pit_strategy' 
  | 'pace_advantage' 
  | 'start_position' 
  | 'overtake' 
  | 'incident' 
  | 'tire_degradation'
  | 'undercut'
  | 'overcut'
  | 'safety_car'
  | 'consistency';

export type ImpactLevel = 'major' | 'moderate' | 'minor';
export type ConfidenceLevel = 'high' | 'medium' | 'low';

export interface Factor {
  type: FactorType;
  impact: ImpactLevel;
  description: string;
  evidence: string;
  lapNumber?: number;
  value?: number;
}

export interface DataPoint {
  label: string;
  value: string | number;
  unit?: string;
  source: string;
}

export interface WhyExplanation {
  summary: string;
  factors: Factor[];
  dataPoints: DataPoint[];
  confidence: ConfidenceLevel;
  insufficientData: boolean;
}

// Computed Metrics Types
export interface DriverPaceStats {
  driverNumber: number;
  averageLapTime: number;
  medianLapTime: number;
  fastestLap: number;
  slowestLap: number;
  consistency: number; // Standard deviation
  validLaps: number;
}

export interface PitStopAnalysis {
  driverNumber: number;
  stops: {
    lap: number;
    duration: number;
    deltaToAverage: number;
    positionBefore?: number;
    positionAfter?: number;
  }[];
  totalPitTime: number;
  numberOfStops: number;
}

export interface PositionChange {
  driverNumber: number;
  fromPosition: number;
  toPosition: number;
  lap: number;
  type: 'gain' | 'loss';
  magnitude: number;
}

export interface RaceEvent {
  type: 'safety_car' | 'vsc' | 'red_flag' | 'overtake' | 'pit_stop' | 'incident';
  lap: number;
  description: string;
  driverNumbers?: number[];
  timestamp?: string;
}
