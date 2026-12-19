import type {
  DepartureResult,
  FallbackSignal,
  GeoPoint,
  PlanRequest,
  PlanResponse,
  RouteOption,
  RouteSegment,
} from '../types/fogwindow';
import {
  classifyVisibility,
  computeRouteMetrics,
  evaluatePostponeAdvice,
  formatIstTime,
} from '../utils/fogClassifier';
import {
  CORRIDOR_LOCATIONS,
  DELHI_AGRA_ROUTES,
  REPLAY_PRESETS,
  type ReplayPreset,
  type RouteTemplate,
} from './corridorData';

function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

function buildDynamicRouteTemplates(origin: GeoPoint, destination: GeoPoint): RouteTemplate[] {
  const straightKm = Math.max(12, haversineKm(origin, destination));
  const originShort = origin.label.split('(')[0].trim();
  const destShort = destination.label.split('(')[0].trim();

  const dLat = destination.lat - origin.lat;
  const dLng = destination.lng - origin.lng;
  const norm = Math.hypot(dLat, dLng) || 1;
  // Perpendicular unit vector in lat/lng space for visually distinct alternate corridors
  const perpLat = -dLng / norm;
  const perpLng = dLat / norm;

  const makeRoute = (
    routeId: string,
    routeName: string,
    roadSummary: string,
    detourFactor: number,
    avgSpeedKmh: number,
    bendDeg: number,
    minorRoadPenaltyMin: number,
    riverBiasScale: number
  ): RouteTemplate => {
    const distanceKm = Math.round(straightKm * detourFactor);
    const baselineDurationMin = Math.max(20, Math.round((distanceKm / avgSpeedKmh) * 60));
    const steps = 6;
    const segKm = Number((distanceKm / steps).toFixed(1));
    const segMin = Math.max(3, Math.round(baselineDurationMin / steps));

    const waypoints: RouteTemplate['waypoints'] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const curve = Math.sin(Math.PI * t) * bendDeg;
      const lat = Number((origin.lat + dLat * t + perpLat * curve).toFixed(4));
      const lng = Number((origin.lng + dLng * t + perpLng * curve).toFixed(4));
      const name =
        i === 0
          ? originShort
          : i === steps
          ? destShort
          : `Corridor Sector ${i} (${Math.round(t * distanceKm)} km)`;

      waypoints.push({
        name,
        lat,
        lng,
        segmentKm: i === 0 ? 0 : segKm,
        segmentMin: i === 0 ? 0 : segMin,
        riverProximityBiasM:
          i === 0 || i === steps ? 0 : Math.round(Math.sin(Math.PI * t) * riverBiasScale),
      });
    }

    return {
      routeId,
      routeName,
      roadSummary,
      distanceKm,
      baselineDurationMin,
      minorRoadPenaltyMin,
      waypoints,
    };
  };

  const arcScale = Math.min(0.14, Math.max(0.03, straightKm / 1400));

  return [
    makeRoute(
      'r1',
      `Primary Highway (${originShort} – ${destShort})`,
      'Simulated primary corridor alignment (Demo mode)',
      1.16,
      58,
      arcScale,
      0,
      -55
    ),
    makeRoute(
      'r2',
      `Alternate Corridor (${originShort} – ${destShort})`,
      'Simulated alternate regional highway alignment (Demo mode)',
      1.26,
      52,
      -arcScale * 1.35,
      8,
      20
    ),
  ];
}

function selectMockRoutes(origin: GeoPoint, destination: GeoPoint): RouteTemplate[] {
  const nearDefaultOrigin = haversineKm(origin, CORRIDOR_LOCATIONS.origins[0]) <= 35;
  const nearDefaultDest = haversineKm(destination, CORRIDOR_LOCATIONS.destinations[0]) <= 22;
  if (nearDefaultOrigin && nearDefaultDest) {
    return DELHI_AGRA_ROUTES;
  }
  return buildDynamicRouteTemplates(origin, destination);
}

/**
 * Parses an ISO string like "2026-12-19T05:00:00+05:30" into epoch ms cleanly.
 */
function parseIsoMs(iso: string): number {
  const ms = Date.parse(iso);
  if (!Number.isNaN(ms)) return ms;
  return Date.parse('2026-12-19T05:00:00+05:30');
}

/**
 * Returns a YYYY-MM-DD date string in IST (+05:30) offset by `daysOffset` days from `nowMs`.
 */
export function getIstDateString(daysOffset = 0, nowMs = Date.now()): string {
  const istMs = nowMs + 5.5 * 3600 * 1000 + daysOffset * 24 * 3600 * 1000;
  const d = new Date(istMs);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/**
 * Formats an epoch ms timestamp as an explicit +05:30 IST ISO-8601 string.
 */
function toIstIso(epochMs: number): string {
  const istMs = epochMs + 5.5 * 3600 * 1000;
  const d = new Date(istMs);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(
    d.getUTCHours()
  )}:${pad(d.getUTCMinutes())}:00+05:30`;
}

function getIstDecimalHour(epochMs: number): number {
  const istMs = epochMs + 5.5 * 3600 * 1000;
  const d = new Date(istMs);
  return d.getUTCHours() + d.getUTCMinutes() / 60;
}

/**
 * Deterministic time-aware visibility curve for a segment at its estimated arrival time.
 */
function simulateArrivalVisibility(
  arrivalEpochMs: number,
  riverBiasM: number,
  routeId: string,
  segmentIdx: number,
  scenarioType: 'optimal_later' | 'severe_postpone' | 'partial_coverage'
): {
  visibilityM: number | null;
  fallback?: FallbackSignal;
  dataSource: string;
  dataAgeMin: number | null;
  isStale: boolean;
} {
  const hour = getIstDecimalHour(arrivalEpochMs);

  // Partial coverage scenario: simulate missing direct visibility & fallback proxy on specific central segments
  if (scenarioType === 'partial_coverage') {
    if (segmentIdx === 4 || segmentIdx === 5) {
      return {
        visibilityM: null,
        dataSource: 'unavailable',
        dataAgeMin: null,
        isStale: true,
      };
    }
    if (segmentIdx === 6) {
      return {
        visibilityM: null,
        fallback: {
          used: true,
          humidityPct: 97,
          tempC: 7.4,
          dewPointC: 6.9,
          windMs: 1.2,
          note: 'Direct visibility missing; cautious fog-likelihood proxy triggered (RH ≥ 95%, ΔT ≤ 1°C, wind < 2 m/s).',
        },
        dataSource: 'open-meteo-fallback-proxy',
        dataAgeMin: 42,
        isStale: false,
      };
    }
  }

  let baseVisM: number;

  if (scenarioType === 'severe_postpone') {
    // Persistent dense fog throughout the morning window
    if (hour < 8.5) {
      baseVisM = 155 + Math.max(0, (hour - 5.0) * 32);
    } else {
      baseVisM = 280 + (hour - 8.5) * 180;
    }
  } else {
    // Standard winter radiation fog: thickest 04:30–06:30, dissipates rapidly after 07:30 sunrise
    if (hour <= 5.5) {
      baseVisM = 210;
    } else if (hour <= 7.0) {
      baseVisM = 210 + (hour - 5.5) * 140; // ~420 m by 07:00
    } else if (hour <= 8.5) {
      baseVisM = 420 + (hour - 7.0) * 480; // ~1140 m by 08:30
    } else if (hour <= 10.5) {
      baseVisM = 1140 + (hour - 8.5) * 650;
    } else {
      baseVisM = 2450;
    }
  }

  // Slight corridor difference: NH-19 urban stretch has slightly more localized exhaust/haze earlier,
  // while Yamuna Expressway open plains have sharper floodplain fog around Jewar/Bajna.
  const routeOffset = routeId === 'r2' ? 35 : routeId === 'r3' ? -15 : 0;
  const computed = Math.max(75, Math.round(baseVisM + riverBiasM + routeOffset));

  return {
    visibilityM: computed,
    dataSource: 'open-meteo-hourly',
    dataAgeMin: scenarioType === 'partial_coverage' ? 38 : 18,
    isStale: false,
  };
}

export function buildPlanResponse(
  request: PlanRequest,
  options?: {
    scenarioType?: 'optimal_later' | 'severe_postpone' | 'partial_coverage';
    isHistoricalReplay?: boolean;
    replayPreset?: ReplayPreset;
  }
): PlanResponse {
  const scenarioType = options?.scenarioType ?? 'optimal_later';
  const startMs = parseIsoMs(request.departureWindow.startIso);
  const endMs = Math.max(startMs, parseIsoMs(request.departureWindow.endIso));
  const stepMs = Math.max(15, request.departureWindow.stepMinutes) * 60 * 1000;

  // Cap departure slots at 8 for safety & API discipline (Section 8)
  const departuresMs: number[] = [];
  for (let t = startMs; t <= endMs && departuresMs.length < 8; t += stepMs) {
    departuresMs.push(t);
  }
  if (departuresMs.length < 3) {
    // Ensure at least 3 departure times per P0 acceptance condition
    while (departuresMs.length < 3) {
      departuresMs.push(departuresMs[departuresMs.length - 1] + stepMs);
    }
  }

  // Travel mode speed factor
  const modeDurationFactor =
    request.mode === 'bus' ? 1.15 : request.mode === 'suv' ? 0.98 : 1.0;

  let totalSegmentsAcrossPlan = 0;
  let missingSegmentsAcrossPlan = 0;
  let fallbackUsedCount = 0;

  const activeTemplates = selectMockRoutes(request.origin, request.destination);

  const results: DepartureResult[] = departuresMs.map((depMs) => {
    const routes: RouteOption[] = activeTemplates.map((tpl) => {
      let cumulativeMin = 0;
      const segments: RouteSegment[] = [];

      for (let i = 1; i < tpl.waypoints.length; i++) {
        const prev = tpl.waypoints[i - 1];
        const curr = tpl.waypoints[i];
        const segTravelMin = Math.round(curr.segmentMin * modeDurationFactor);
        const midpointMin = cumulativeMin + segTravelMin / 2;
        cumulativeMin += segTravelMin;

        const arrivalMs = depMs + midpointMin * 60 * 1000;
        const sample = simulateArrivalVisibility(
          arrivalMs,
          curr.riverProximityBiasM,
          tpl.routeId,
          i,
          scenarioType
        );

        totalSegmentsAcrossPlan++;
        if (sample.visibilityM === null && !sample.fallback?.used) {
          missingSegmentsAcrossPlan++;
        }
        if (sample.fallback?.used) {
          fallbackUsedCount++;
        }

        const classified = classifyVisibility(
          sample.visibilityM,
          sample.fallback,
          sample.isStale
        );

        segments.push({
          segmentId: `${tpl.routeId}-s${i}`,
          segmentName: `${prev.name.split('–')[0].trim()} → ${curr.name}`,
          coordinates: [
            [prev.lat, prev.lng],
            [curr.lat, curr.lng],
          ],
          samplePoint: [
            Number(((prev.lat + curr.lat) / 2).toFixed(4)),
            Number(((prev.lng + curr.lng) / 2).toFixed(4)),
          ],
          distanceKm: curr.segmentKm,
          travelMin: segTravelMin,
          estimatedArrival: toIstIso(arrivalMs),
          visibilityM: sample.visibilityM,
          level: classified.level,
          fogWeight: classified.fogWeight,
          fallbackSignal: sample.fallback,
          dataSource: sample.dataSource,
          dataAgeMin: sample.dataAgeMin,
        });
      }

      const baselineDurationMin = Math.round(tpl.baselineDurationMin * modeDurationFactor);
      const metrics = computeRouteMetrics(
        segments,
        baselineDurationMin,
        request.preferences,
        tpl.minorRoadPenaltyMin
      );

      return {
        routeId: tpl.routeId,
        routeName: tpl.routeName,
        roadSummary: tpl.roadSummary,
        distanceKm: tpl.distanceKm,
        durationMin: baselineDurationMin,
        minorRoadPenaltyMin: request.preferences.includeMinorRoadPenalty
          ? tpl.minorRoadPenaltyMin
          : 0,
        ...metrics,
        segments,
      };
    });

    // Rank routes using fog exposure first, then duration
    routes.sort((a, b) => {
      if (a.fogMinutes !== b.fogMinutes) return a.fogMinutes - b.fogMinutes;
      return a.durationMin - b.durationMin;
    });

    return {
      departure: toIstIso(depMs),
      routes,
    };
  });

  const weatherCoveragePct =
    totalSegmentsAcrossPlan > 0
      ? Math.round(
          ((totalSegmentsAcrossPlan - missingSegmentsAcrossPlan) / totalSegmentsAcrossPlan) * 100
        )
      : 0;

  // Find best (departure, route) option by lowest fogMinutes, then composite score, then duration
  let bestDep = results[0];
  let bestRoute = results[0].routes[0];
  for (const res of results) {
    for (const r of res.routes) {
      if (
        r.fogMinutes < bestRoute.fogMinutes ||
        (r.fogMinutes === bestRoute.fogMinutes && r.durationMin < bestRoute.durationMin)
      ) {
        bestDep = res;
        bestRoute = r;
      }
    }
  }

  const earliestBestRoute = results[0].routes[0];
  const { advice, confidence } = evaluatePostponeAdvice(
    bestRoute.fogMinutes,
    weatherCoveragePct,
    request.preferences
  );

  const warnings: string[] = [];
  if (missingSegmentsAcrossPlan > 0) {
    warnings.push(
      `${missingSegmentsAcrossPlan} segment snapshots across the window returned unavailable visibility and are marked Unknown (not treated as clear).`
    );
  }
  if (fallbackUsedCount > 0) {
    warnings.push(
      `Fallback humidity/dew-point fog-likelihood proxy used on ${fallbackUsedCount} segment evaluations; not a measured visibility reading.`
    );
  }
  if (advice === 'postpone_or_reassess') {
    if (weatherCoveragePct < request.preferences.minCoveragePct) {
      warnings.push(
        `Weather coverage (${weatherCoveragePct}%) is below your configured minimum (${request.preferences.minCoveragePct}%).`
      );
    } else {
      warnings.push(
        `Every departure/route option exceeds your configured ${request.preferences.maxExposureMinutes}-minute fog exposure threshold (lowest available: ${bestRoute.fogMinutes} min).`
      );
    }
  }

  const forecastLeadHours = options?.isHistoricalReplay ? 3 : 4;
  const replayDate = options?.replayPreset?.scenarioDate ?? '2025-12-29';
  const dataAsOf = options?.isHistoricalReplay
    ? `${replayDate}T04:00:00+05:30`
    : toIstIso(Date.now());

  const recommendation =
    advice === 'postpone_or_reassess'
      ? {
          departure: null,
          routeId: null,
          routeName: null,
          reason:
            weatherCoveragePct < request.preferences.minCoveragePct
              ? `Insufficient weather coverage (${weatherCoveragePct}% < ${request.preferences.minCoveragePct}% minimum)`
              : `All options exceed ${request.preferences.maxExposureMinutes} min fog-exposure threshold`,
          explanation:
            weatherCoveragePct < request.preferences.minCoveragePct
              ? `Forecast visibility data is missing on ${missingSegmentsAcrossPlan} corridor segment evaluations. FogWindow will not force a route recommendation when coverage falls below ${request.preferences.minCoveragePct}%. Reassess once updated observations arrive.`
              : `Even the lowest-exposure window (${formatIstTime(bestDep.departure)} via ${bestRoute.routeName}) carries ${bestRoute.fogMinutes} predicted fog minutes with a ${bestRoute.peakSegmentLevel} peak segment (${bestRoute.peakSegmentName}). Postponing departure or reassessing later is advised; conditions may change.`,
        }
      : {
          departure: bestDep.departure,
          routeId: bestRoute.routeId,
          routeName: bestRoute.routeName,
          reason: `Lower predicted fog exposure (${bestRoute.fogMinutes} fog min vs ${earliestBestRoute.fogMinutes} fog min at ${formatIstTime(results[0].departure)})`,
          explanation: `Departing at ${formatIstTime(bestDep.departure)} on ${bestRoute.routeName} yields ${bestRoute.fogMinutes} predicted fog-exposure minutes and a Fog Avoidance Score of ${bestRoute.fogAvoidanceScore}/100, compared with ${earliestBestRoute.fogMinutes} fog minutes if departing at ${formatIstTime(results[0].departure)}. Peak segment condition: ${bestRoute.peakSegmentLevel} near ${bestRoute.peakSegmentName}. Forecast conditions may change.`,
        };

  return {
    results,
    recommendation,
    advice,
    quality: {
      weatherCoveragePct,
      confidence,
      forecastLeadHours,
      dataAsOf,
      missingSegmentsCount: missingSegmentsAcrossPlan,
      totalSegmentsCount: totalSegmentsAcrossPlan,
      warnings,
    },
    isHistoricalReplay: options?.isHistoricalReplay ?? false,
    replayMeta: options?.replayPreset?.meta,
  };
}

export function createDefaultPlanRequest(nowMs = Date.now()): PlanRequest {
  // Default to tomorrow morning in IST so early-morning 05:00-08:00 windows are always
  // in the future (never >24h in the past) and inside the 7-day forecast horizon.
  const defaultDate = getIstDateString(1, nowMs);
  return {
    origin: CORRIDOR_LOCATIONS.origins[0],
    destination: CORRIDOR_LOCATIONS.destinations[0],
    departureWindow: {
      startIso: `${defaultDate}T05:00:00+05:30`,
      endIso: `${defaultDate}T08:00:00+05:30`,
      stepMinutes: 30,
    },
    mode: 'cab',
    preferences: {
      maxExposureMinutes: 45,
      minCoveragePct: 75,
      alphaSlowdown: 0.4,
      includeMinorRoadPenalty: false,
    },
  };
}

export const DEFAULT_PLAN_REQUEST: PlanRequest = createDefaultPlanRequest();

export const CANONICAL_MOCK_RESPONSE: PlanResponse = buildPlanResponse(DEFAULT_PLAN_REQUEST, {
  scenarioType: 'optimal_later',
  isHistoricalReplay: false,
});

export function buildReplayResponse(scenarioId: string): PlanResponse {
  const preset =
    REPLAY_PRESETS.find((p) => p.meta.scenarioId === scenarioId) ?? REPLAY_PRESETS[0];

  const replayRequest: PlanRequest = {
    ...DEFAULT_PLAN_REQUEST,
    departureWindow: {
      startIso: `${preset.scenarioDate}T05:00:00+05:30`,
      endIso: `${preset.scenarioDate}T08:00:00+05:30`,
      stepMinutes: 30,
    },
    preferences: {
      ...DEFAULT_PLAN_REQUEST.preferences,
      maxExposureMinutes: preset.defaultThresholdMin,
      minCoveragePct: preset.defaultMinCoveragePct,
    },
  };

  return buildPlanResponse(replayRequest, {
    scenarioType: preset.scenarioType,
    isHistoricalReplay: true,
    replayPreset: preset,
  });
}
