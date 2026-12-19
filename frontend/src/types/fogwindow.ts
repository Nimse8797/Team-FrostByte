export type FogLevel = 'dense' | 'moderate' | 'light' | 'clear' | 'unknown';

export type ConfidenceLevel = 'low' | 'medium' | 'high';

export type AdviceType = 'proceed_with_care' | 'postpone_or_reassess';

export type TravelMode = 'car' | 'cab' | 'suv' | 'bus';

export type DataSourceMode = 'mock' | 'live';

export type AppView = 'planner' | 'replay' | 'validation';

export type SimulatedState = 'normal' | 'loading' | 'empty' | 'partial' | 'error';

export interface GeoPoint {
  label: string;
  lat: number;
  lng: number;
}

export interface PlanPreferences {
  maxExposureMinutes: number;
  minCoveragePct: number;
  alphaSlowdown: number;
  includeMinorRoadPenalty: boolean;
}

export interface PlanRequest {
  origin: GeoPoint;
  destination: GeoPoint;
  departureWindow: {
    startIso: string;
    endIso: string;
    stepMinutes: number;
  };
  mode: TravelMode;
  preferences: PlanPreferences;
}

export interface FallbackSignal {
  used: boolean;
  humidityPct: number;
  tempC: number;
  dewPointC: number;
  windMs: number;
  note: string;
}

export interface RouteSegment {
  segmentId: string;
  segmentName: string;
  coordinates: [number, number][]; // [lat, lng] polyline
  samplePoint: [number, number]; // [lat, lng]
  distanceKm: number;
  travelMin: number;
  estimatedArrival: string;
  visibilityM: number | null;
  level: FogLevel;
  fogWeight: number | null;
  fallbackSignal?: FallbackSignal;
  dataSource: string;
  dataAgeMin: number | null;
}

export interface RouteOption {
  routeId: string;
  routeName: string;
  roadSummary: string;
  distanceKm: number;
  durationMin: number;
  fogMinutes: number;
  fogAdjustedMin: number;
  fogAvoidanceScore: number;
  compositeExposureScore: number;
  peakSegmentLevel: FogLevel;
  peakSegmentName: string;
  peakSegmentIndex: number;
  minorRoadPenaltyMin?: number;
  segments: RouteSegment[];
}

export interface DepartureResult {
  departure: string;
  routes: RouteOption[];
}

export interface Recommendation {
  departure: string | null;
  routeId: string | null;
  routeName?: string | null;
  reason: string;
  explanation: string;
}

export interface DataQuality {
  weatherCoveragePct: number;
  confidence: ConfidenceLevel;
  forecastLeadHours: number;
  dataAsOf: string;
  missingSegmentsCount: number;
  totalSegmentsCount: number;
  warnings: string[];
}

export interface ReplayMetadata {
  scenarioId: string;
  title: string;
  dateLabel: string;
  description: string;
  expectedOutcome: string;
}

export interface PlanResponse {
  results: DepartureResult[];
  recommendation: Recommendation;
  advice: AdviceType;
  quality: DataQuality;
  isHistoricalReplay?: boolean;
  replayMeta?: ReplayMetadata;
}

export interface HealthResponse {
  status: 'ok' | 'degraded';
  version: string;
  service: string;
  timestamp: string;
}

export interface VoiceResponse {
  audioBase64: string;
  contentType: string;
  voiceId: string;
  languageCode: string;
  provider: string;
}

export interface MetarStationComparison {
  icao: string;
  stationName: string;
  corridorAnchor: string;
  avgDistanceToSampleKm: number;
  observationOffsetMin: number;
  samplesCompared: number;
  hits: number;
  misses: number;
  falseAlarms: number;
  correctNegatives: number;
}

export interface ValidationHourlyPoint {
  hourLabel: string;
  forecastVisibilityM: number;
  metarObservedM: number;
  thresholdM: number;
  outcome: 'Hit' | 'Miss' | 'False Alarm' | 'Correct Clear';
}

export interface ValidationReport {
  corridor: string;
  samplePeriod: string;
  lowVisibilityThresholdM: number;
  totalPlannedSamples: number;
  usablePairedSamples: number;
  metrics: {
    precision: number;
    recall: number;
    falseAlarmRate: number;
    missRate: number;
    coveragePct: number;
  };
  stations: MetarStationComparison[];
  hourlyTrace: ValidationHourlyPoint[];
  limitations: string[];
}
