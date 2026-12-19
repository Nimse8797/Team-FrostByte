import type { GeoPoint, ReplayMetadata } from '../types/fogwindow';

export const CORRIDOR_BOUNDS = {
  latMin: 26.5,
  latMax: 29.5,
  lngMin: 76.0,
  lngMax: 79.0,
} as const;

export interface CorridorPlace extends GeoPoint {
  region: 'Delhi NCR' | 'Western UP' | 'Haryana' | 'Rajasthan';
}

export const CORRIDOR_PLACES: CorridorPlace[] = [
  // Delhi NCR
  { label: 'New Delhi (Connaught Place)', lat: 28.6139, lng: 77.209, region: 'Delhi NCR' },
  { label: 'IGI Airport Terminal 3 (Delhi)', lat: 28.5562, lng: 77.1, region: 'Delhi NCR' },
  { label: 'Anand Vihar ISBT (Delhi)', lat: 28.6469, lng: 77.316, region: 'Delhi NCR' },
  { label: 'Noida Sector 18 / Mahamaya', lat: 28.5672, lng: 77.321, region: 'Delhi NCR' },
  { label: 'Greater Noida (Pari Chowk)', lat: 28.4671, lng: 77.5138, region: 'Delhi NCR' },
  { label: 'Jewar (Noida Intl Airport)', lat: 28.1325, lng: 77.547, region: 'Delhi NCR' },
  { label: 'Gurugram (Cyber Hub)', lat: 28.495, lng: 77.0895, region: 'Delhi NCR' },
  { label: 'Manesar (NH-48)', lat: 28.3512, lng: 76.941, region: 'Haryana' },
  { label: 'Faridabad (NH-19)', lat: 28.4089, lng: 77.3178, region: 'Delhi NCR' },
  { label: 'Ghaziabad (NH-9)', lat: 28.6692, lng: 77.4538, region: 'Delhi NCR' },

  // Western UP
  { label: 'Agra (Taj East / Inner Ring)', lat: 27.1767, lng: 78.0081, region: 'Western UP' },
  { label: 'Agra (Sikandra / NH-19)', lat: 27.2206, lng: 77.951, region: 'Western UP' },
  { label: 'Mathura (Vrindavan Exit)', lat: 27.5706, lng: 77.74, region: 'Western UP' },
  { label: 'Fatehpur Sikri', lat: 27.0945, lng: 77.6679, region: 'Western UP' },
  { label: 'Aligarh (GT Road / Bypass)', lat: 27.8974, lng: 78.088, region: 'Western UP' },
  { label: 'Firozabad (NH-19)', lat: 27.1591, lng: 78.3957, region: 'Western UP' },
  { label: 'Meerut (Delhi–Meerut Expy)', lat: 28.9845, lng: 77.7064, region: 'Western UP' },
  { label: 'Hapur (NH-9)', lat: 28.7306, lng: 77.7759, region: 'Western UP' },
  { label: 'Muzaffarnagar (NH-58)', lat: 29.4727, lng: 77.7085, region: 'Western UP' },
  { label: 'Moradabad (NH-9)', lat: 28.8386, lng: 78.7733, region: 'Western UP' },

  // Haryana & NE Rajasthan
  { label: 'Palwal (KMP / NH-19)', lat: 28.1487, lng: 77.332, region: 'Haryana' },
  { label: 'Sonipat (NH-44)', lat: 28.9931, lng: 77.0151, region: 'Haryana' },
  { label: 'Panipat (NH-44)', lat: 29.3909, lng: 76.9635, region: 'Haryana' },
  { label: 'Rohtak (NH-9)', lat: 28.8955, lng: 76.6066, region: 'Haryana' },
  { label: 'Bharatpur (NH-21)', lat: 27.2152, lng: 77.503, region: 'Rajasthan' },
  { label: 'Alwar', lat: 27.553, lng: 76.6346, region: 'Rajasthan' },
  { label: 'Neemrana (NH-48)', lat: 27.9889, lng: 76.3883, region: 'Rajasthan' },
];

export const CORRIDOR_LOCATIONS: {
  origins: GeoPoint[];
  destinations: GeoPoint[];
} = {
  origins: [
    CORRIDOR_PLACES[0], // New Delhi (Connaught Place)
    CORRIDOR_PLACES[3], // Noida Sector 18
    CORRIDOR_PLACES[6], // Gurugram
  ],
  destinations: [
    CORRIDOR_PLACES[10], // Agra (Taj East / Inner Ring)
    CORRIDOR_PLACES[12], // Mathura (Vrindavan Exit)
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
  scenarioDate: string;
  defaultThresholdMin: number;
  defaultMinCoveragePct: number;
}

export const REPLAY_PRESETS: ReplayPreset[] = [
  {
    meta: {
      scenarioId: 'replay-2025-12-24-forecast-miss',
      title: '24 Dec 2025 · Forecast Miss (Observed 97m vs Forecast Clear)',
      dateLabel: '2025-12-24 (Historical Replay)',
      description:
        'Observed at Delhi airport (METAR): 97 m at 05:00 IST, lifting to 1,000 m at 10:00 IST — while the saved Open-Meteo forecast showed clear conditions. Demonstrates why FogWindow reports uncertainty and validation miss rates honestly.',
      expectedOutcome: 'Demonstrates forecast clear vs observed fog & honest validation caveats.',
    },
    scenarioType: 'optimal_later',
    scenarioDate: '2025-12-24',
    defaultThresholdMin: 45,
    defaultMinCoveragePct: 75,
  },
  {
    meta: {
      scenarioId: 'replay-2025-12-29-dense',
      title: '29 Dec 2025 · Persistent Dense Fog (Postpone Case)',
      dateLabel: '2025-12-29 (Historical Replay)',
      description:
        'Observed at Delhi airport (METAR): 48 m visibility across every reading from 05:00 to 08:00 IST. Every departure window exceeds the exposure threshold.',
      expectedOutcome: 'Postpone or reassess later — never force a recommendation.',
    },
    scenarioType: 'severe_postpone',
    scenarioDate: '2025-12-29',
    defaultThresholdMin: 45,
    defaultMinCoveragePct: 75,
  },
  {
    meta: {
      scenarioId: 'replay-2025-12-29-partial',
      title: '29 Dec 2025 · Missing Visibility Data + Fallback Proxy',
      dateLabel: '2025-12-29 (Historical Replay)',
      description:
        'Simulates missing Open-Meteo direct visibility along central corridor segments where cautious humidity/dew-point proxy (RH ≥95%, ΔT ≤1°C, wind <2 m/s) and Unknown segments lower confidence.',
      expectedOutcome: 'Explicitly lower confidence, mark Unknown segments, and advise postpone/reassess.',
    },
    scenarioType: 'partial_coverage',
    scenarioDate: '2025-12-29',
    defaultThresholdMin: 45,
    defaultMinCoveragePct: 80,
  },
];
