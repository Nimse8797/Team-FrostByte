import type { GeoPoint, ReplayMetadata, ValidationReport } from '../types/fogwindow';

export const CORRIDOR_LOCATIONS: {
  origins: GeoPoint[];
  destinations: GeoPoint[];
} = {
  origins: [
    { label: 'New Delhi (Connaught Place)', lat: 28.6139, lng: 77.209 },
    { label: 'Noida Sector 18 / Mahamaya', lat: 28.5672, lng: 77.321 },
    { label: 'Gurugram (Cyber Hub)', lat: 28.495, lng: 77.0895 },
  ],
  destinations: [
    { label: 'Agra (Taj East / Inner Ring)', lat: 27.1767, lng: 78.0081 },
    { label: 'Mathura (Vrindavan Exit)', lat: 27.5706, lng: 77.74 },
  ],
};

export interface RouteTemplate {
  routeId: string;
  routeName: string;
  roadSummary: string;
  distanceKm: number;
  baselineDurationMin: number;
  minorRoadPenaltyMin: number;
  waypoints: {
    name: string;
    lat: number;
    lng: number;
    segmentKm: number;
    segmentMin: number;
    riverProximityBiasM: number; // Negative = thicker radiation fog near river/canal/open fields
  }[];
}

export const DELHI_AGRA_ROUTES: RouteTemplate[] = [
  {
    routeId: 'r1',
    routeName: 'Yamuna Expressway (NE-2)',
    roadSummary: 'Access-controlled 6-lane expressway via Greater Noida & Jewar',
    distanceKm: 212,
    baselineDurationMin: 185,
    minorRoadPenaltyMin: 0,
    waypoints: [
      { name: 'Delhi – DND / Kalindi Kunj', lat: 28.6139, lng: 77.209, segmentKm: 0, segmentMin: 0, riverProximityBiasM: 0 },
      { name: 'Mahamaya – Noida Sec 128', lat: 28.532, lng: 77.345, segmentKm: 22, segmentMin: 22, riverProximityBiasM: -60 },
      { name: 'Greater Noida Zero Point', lat: 28.448, lng: 77.515, segmentKm: 24, segmentMin: 20, riverProximityBiasM: -40 },
      { name: 'Dankaur – Galgotias Stretch', lat: 28.321, lng: 77.558, segmentKm: 20, segmentMin: 16, riverProximityBiasM: -110 },
      { name: 'Jewar Open Plains & Toll', lat: 28.1286, lng: 77.5542, segmentKm: 26, segmentMin: 21, riverProximityBiasM: -140 },
      { name: 'Tappal – Khair Interchange', lat: 27.972, lng: 77.624, segmentKm: 22, segmentMin: 18, riverProximityBiasM: -120 },
      { name: 'Bajna – Yamuna Floodplain', lat: 27.805, lng: 77.685, segmentKm: 23, segmentMin: 19, riverProximityBiasM: -160 },
      { name: 'Vrindavan – Mant Cut', lat: 27.5706, lng: 77.74, segmentKm: 28, segmentMin: 23, riverProximityBiasM: -90 },
      { name: 'Baldeo – Sadabad Stretch', lat: 27.402, lng: 77.848, segmentKm: 21, segmentMin: 18, riverProximityBiasM: -50 },
      { name: 'Khandauli – Agra Ring Rd', lat: 27.285, lng: 77.968, segmentKm: 16, segmentMin: 15, riverProximityBiasM: 40 },
      { name: 'Agra Inner Ring (Taj East)', lat: 27.1767, lng: 78.0081, segmentKm: 10, segmentMin: 13, riverProximityBiasM: 90 },
    ],
  },
  {
    routeId: 'r2',
    routeName: 'NH-19 (Old Mathura Road)',
    roadSummary: 'National highway via Faridabad, Palwal, Kosi Kalan & Mathura',
    distanceKm: 226,
    baselineDurationMin: 232,
    minorRoadPenaltyMin: 12,
    waypoints: [
      { name: 'Delhi – Ashram / Badarpur', lat: 28.6139, lng: 77.209, segmentKm: 0, segmentMin: 0, riverProximityBiasM: 0 },
      { name: 'Faridabad – Ballabhgarh', lat: 28.382, lng: 77.319, segmentKm: 28, segmentMin: 34, riverProximityBiasM: 60 },
      { name: 'Palwal Agricultural Belt', lat: 28.1487, lng: 77.332, segmentKm: 29, segmentMin: 28, riverProximityBiasM: -50 },
      { name: 'Hodal – UP Border', lat: 27.8902, lng: 77.3679, segmentKm: 31, segmentMin: 29, riverProximityBiasM: -70 },
      { name: 'Kosi Kalan – Chhata', lat: 27.745, lng: 77.485, segmentKm: 23, segmentMin: 23, riverProximityBiasM: -60 },
      { name: 'Vrindavan Gate – Akbarpur', lat: 27.585, lng: 77.612, segmentKm: 24, segmentMin: 24, riverProximityBiasM: -40 },
      { name: 'Mathura City Bypass', lat: 27.4924, lng: 77.6737, segmentKm: 18, segmentMin: 22, riverProximityBiasM: 30 },
      { name: 'Farah – Refinery Stretch', lat: 27.322, lng: 77.7575, segmentKm: 24, segmentMin: 24, riverProximityBiasM: -50 },
      { name: 'Sikandra – Agra NH-19', lat: 27.2206, lng: 77.951, segmentKm: 28, segmentMin: 28, riverProximityBiasM: 60 },
      { name: 'Agra Inner Ring (Taj East)', lat: 27.1767, lng: 78.0081, segmentKm: 21, segmentMin: 20, riverProximityBiasM: 90 },
    ],
  },
  {
    routeId: 'r3',
    routeName: 'Eastern Peripheral + Yamuna',
    roadSummary: 'Bypassing central Noida via Ghaziabad EPE before joining Yamuna Exp.',
    distanceKm: 238,
    baselineDurationMin: 214,
    minorRoadPenaltyMin: 6,
    waypoints: [
      { name: 'Delhi – Akshardham / NH-9', lat: 28.6139, lng: 77.209, segmentKm: 0, segmentMin: 0, riverProximityBiasM: 0 },
      { name: 'Ghaziabad – Dasna EPE', lat: 28.6692, lng: 77.4538, segmentKm: 29, segmentMin: 30, riverProximityBiasM: 30 },
      { name: 'Dadri – EPE Canal Crossing', lat: 28.5495, lng: 77.554, segmentKm: 22, segmentMin: 20, riverProximityBiasM: -120 },
      { name: 'Gautam Buddha Nagar Join', lat: 28.382, lng: 77.568, segmentKm: 25, segmentMin: 22, riverProximityBiasM: -100 },
      { name: 'Jewar Open Plains & Toll', lat: 28.1286, lng: 77.5542, segmentKm: 31, segmentMin: 25, riverProximityBiasM: -140 },
      { name: 'Tappal – Bajna Floodplain', lat: 27.826, lng: 77.674, segmentKm: 39, segmentMin: 32, riverProximityBiasM: -150 },
      { name: 'Vrindavan – Mant Cut', lat: 27.5706, lng: 77.74, segmentKm: 32, segmentMin: 27, riverProximityBiasM: -80 },
      { name: 'Khandauli – Agra Ring Rd', lat: 27.285, lng: 77.968, segmentKm: 39, segmentMin: 33, riverProximityBiasM: 20 },
      { name: 'Agra Inner Ring (Taj East)', lat: 27.1767, lng: 78.0081, segmentKm: 21, segmentMin: 25, riverProximityBiasM: 90 },
    ],
  },
];

export const METAR_AIRPORTS = [
  {
    icao: 'VIDP',
    name: 'Indira Gandhi Intl Airport (New Delhi)',
    lat: 28.5562,
    lng: 77.1,
    note: 'Northern corridor reference — airport runway RVR differs from open-highway microclimates.',
  },
  {
    icao: 'VIAG',
    name: 'Agra Airport / Kheria Air Force Stn',
    lat: 27.1575,
    lng: 77.9609,
    note: 'Southern corridor reference — 12–45 km away from Yamuna floodplain segments.',
  },
];

export interface ReplayPreset {
  meta: ReplayMetadata;
  scenarioType: 'optimal_later' | 'severe_postpone' | 'partial_coverage';
  defaultThresholdMin: number;
  defaultMinCoveragePct: number;
}

export const REPLAY_PRESETS: ReplayPreset[] = [
  {
    meta: {
      scenarioId: 'replay-2025-12-28-morning',
      title: '28 Dec 2025 · Radiation Fog Clearing by 07:30 IST',
      dateLabel: '2025-12-28 (Historical Replay)',
      description:
        'Classic winter radiation fog along Jewar–Bajna plains from 05:00 to 06:30 IST (<180 m visibility) that lifts after sunrise, making a 07:30 IST departure significantly lower in predicted fog exposure.',
      expectedOutcome: 'Recommend delaying departure from 05:00 to 07:30 IST on Yamuna Expressway.',
    },
    scenarioType: 'optimal_later',
    defaultThresholdMin: 45,
    defaultMinCoveragePct: 75,
  },
  {
    meta: {
      scenarioId: 'replay-2026-01-04-dense',
      title: '04 Jan 2026 · Persistent Dense Fog (Postpone Case)',
      dateLabel: '2026-01-04 (Historical Replay)',
      description:
        'Severe western-disturbance moisture trapped across the Yamuna basin. Every departure window between 05:00 and 08:00 IST exceeds the 45-minute exposure threshold with <200 m segments.',
      expectedOutcome: 'Postpone or reassess later — never force a recommendation.',
    },
    scenarioType: 'severe_postpone',
    defaultThresholdMin: 45,
    defaultMinCoveragePct: 75,
  },
  {
    meta: {
      scenarioId: 'replay-2026-01-11-partial',
      title: '11 Jan 2026 · Sparse Visibility Feed + Fallback Proxy',
      dateLabel: '2026-01-11 (Historical Replay)',
      description:
        'Simulates missing Open-Meteo direct visibility on 3 central highway segments where cautious humidity/dew-point proxy (RH ≥95%, ΔT ≤1°C, wind <2 m/s) and Unknown segments reduce confidence to Low.',
      expectedOutcome: 'Explicitly lower confidence, mark Unknown segments, and advise caution or reassessment.',
    },
    scenarioType: 'partial_coverage',
    defaultThresholdMin: 45,
    defaultMinCoveragePct: 80,
  },
];

export const MOCK_VALIDATION_REPORT: ValidationReport = {
  corridor: 'Delhi – Agra Corridor (Yamuna Expressway & NH-19)',
  samplePeriod: '15 Dec 2025 – 15 Jan 2026 (04:00–10:00 IST hourly snapshots)',
  lowVisibilityThresholdM: 500,
  totalPlannedSamples: 248,
  usablePairedSamples: 232,
  metrics: {
    precision: 0.78,
    recall: 0.84,
    falseAlarmRate: 0.16,
    missRate: 0.16,
    coveragePct: 93.5,
  },
  stations: [
    {
      icao: 'VIDP',
      stationName: 'Indira Gandhi Intl (Delhi)',
      corridorAnchor: 'Northern Gateway (0–35 km)',
      avgDistanceToSampleKm: 18.4,
      observationOffsetMin: 12,
      samplesCompared: 124,
      hits: 41,
      misses: 7,
      falseAlarms: 11,
      correctNegatives: 65,
    },
    {
      icao: 'VIAG',
      stationName: 'Agra Airport (Kheria)',
      corridorAnchor: 'Southern Gateway (185–215 km)',
      avgDistanceToSampleKm: 14.8,
      observationOffsetMin: 15,
      samplesCompared: 124,
      hits: 33,
      misses: 7,
      falseAlarms: 10,
      correctNegatives: 74,
    },
  ],
  hourlyTrace: [
    { hourLabel: '04:30', forecastVisibilityM: 180, metarObservedM: 200, thresholdM: 500, outcome: 'Hit' },
    { hourLabel: '05:30', forecastVisibilityM: 140, metarObservedM: 150, thresholdM: 500, outcome: 'Hit' },
    { hourLabel: '06:30', forecastVisibilityM: 240, metarObservedM: 350, thresholdM: 500, outcome: 'Hit' },
    { hourLabel: '07:30', forecastVisibilityM: 420, metarObservedM: 650, thresholdM: 500, outcome: 'False Alarm' },
    { hourLabel: '08:30', forecastVisibilityM: 780, metarObservedM: 450, thresholdM: 500, outcome: 'Miss' },
    { hourLabel: '09:30', forecastVisibilityM: 1350, metarObservedM: 1400, thresholdM: 500, outcome: 'Correct Clear' },
    { hourLabel: '10:30', forecastVisibilityM: 2400, metarObservedM: 2200, thresholdM: 500, outcome: 'Correct Clear' },
  ],
  limitations: [
    'Airport METAR stations (VIDP, VIAG) are located 12–45 km away from open-agricultural and river-basin segments near Jewar and Bajna; airport readings do not represent visibility across the entire highway.',
    'Open-Meteo visibility is gridded hourly model output; sudden localized canal or stubble-smoke fog patches can produce misses between grid cells.',
    'METAR reports arrive in 30-minute intervals, introducing up to ±15 minutes observation-time offset against interpolated segment arrival ETAs.',
    '16 of 248 planned corridor samples (6.5%) had stale or unavailable gridded visibility and were excluded from binary accuracy counts rather than imputed as clear.',
  ],
};
