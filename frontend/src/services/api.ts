import type {
  DataSourceMode,
  HealthResponse,
  PlanRequest,
  PlanResponse,
  SimulatedState,
  ValidationReport,
  VoiceResponse,
} from '../types/fogwindow';
import { buildPlanResponse, buildReplayResponse } from '../mocks/mockGenerator';
import validationReport from '../mocks/validationReport.json';
import { CORRIDOR_BOUNDS } from '../mocks/corridorData';
import { isWithinCorridorBounds } from './geocoding';
import { classifyVisibility, computeRouteMetrics, evaluatePostponeAdvice } from '../utils/fogClassifier';

export class ApiError extends Error {
  statusCode?: number;
  code: string;

  constructor(message: string, code = 'API_ERROR', statusCode?: number) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

function liveApiBaseUrl(apiBaseUrl: string): string {
  const cleanBase = apiBaseUrl.replace(/\/+$/, '');
  if (!cleanBase) {
    throw new ApiError(
      'Live API URL is not configured. Open API Settings in the top bar or switch to Mock Contract mode.',
      'MISSING_API_URL'
    );
  }
  return cleanBase;
}

export function getDefaultApiBaseUrl(): string {
  return (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() || '';
}

export function getDefaultDataMode(): DataSourceMode {
  const explicit = (import.meta.env.VITE_DEFAULT_DATA_MODE as string | undefined)
    ?.trim()
    .toLowerCase();
  if (explicit === 'live' || explicit === 'mock') return explicit;
  return getDefaultApiBaseUrl() ? 'live' : 'mock';
}

export function validatePlanRequest(req: PlanRequest): string | null {
  const { origin, destination, departureWindow, preferences } = req;
  if (
    !Number.isFinite(origin.lat) ||
    !Number.isFinite(origin.lng) ||
    origin.lat < -90 ||
    origin.lat > 90 ||
    origin.lng < -180 ||
    origin.lng > 180
  ) {
    return 'Origin coordinates are invalid.';
  }
  if (
    !Number.isFinite(destination.lat) ||
    !Number.isFinite(destination.lng) ||
    destination.lat < -90 ||
    destination.lat > 90 ||
    destination.lng < -180 ||
    destination.lng > 180
  ) {
    return 'Destination coordinates are invalid.';
  }
  if (
    Math.abs(origin.lat - destination.lat) < 0.002 &&
    Math.abs(origin.lng - destination.lng) < 0.002
  ) {
    return 'Origin and destination must be different locations.';
  }
  if (!isWithinCorridorBounds(origin.lat, origin.lng) || !isWithinCorridorBounds(destination.lat, destination.lng)) {
    return `Selected points must lie within the supported North India corridor (${CORRIDOR_BOUNDS.latMin}–${CORRIDOR_BOUNDS.latMax}°N, ${CORRIDOR_BOUNDS.lngMin}–${CORRIDOR_BOUNDS.lngMax}°E).`;
  }
  const startMs = Date.parse(departureWindow.startIso);
  const endMs = Date.parse(departureWindow.endIso);
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) {
    return 'Departure window timestamps must be valid ISO-8601 dates.';
  }
  if (endMs < startMs) {
    return 'Departure window end time must be after the start time.';
  }
  const hoursSpan = (endMs - startMs) / (1000 * 3600);
  if (hoursSpan > 8) {
    return 'Departure window cannot exceed 8 hours (API rate-limit safeguard).';
  }
  if (preferences.maxExposureMinutes < 5 || preferences.maxExposureMinutes > 180) {
    return 'Exposure threshold must be between 5 and 180 minutes.';
  }
  return null;
}

async function fetchJsonWithTimeout<T>(
  url: string,
  init: RequestInit,
  timeoutMs = 10000
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const hasBody = init.body !== undefined && init.body !== null;
  try {
    const res = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
        ...(init.headers || {}),
      },
    });
    if (!res.ok) {
      let detail = `Request failed with HTTP ${res.status}`;
      try {
        const body = (await res.json()) as { message?: string; error?: string };
        detail = body.message || body.error || detail;
      } catch {
        // Keep HTTP status detail
      }
      throw new ApiError(detail, 'HTTP_ERROR', res.status);
    }
    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiError(`API request timed out after ${timeoutMs / 1000} seconds.`, 'TIMEOUT');
    }
    throw new ApiError(
      err instanceof Error ? err.message : 'Unable to reach FogWindow API endpoint.',
      'NETWORK_ERROR'
    );
  } finally {
    clearTimeout(timer);
  }
}

export async function checkHealth(
  mode: DataSourceMode,
  apiBaseUrl: string
): Promise<HealthResponse> {
  if (mode === 'mock') {
    return {
      status: 'ok',
      version: '1.0.0-mock',
      service: 'fogwindow-contract-simulator',
      timestamp: new Date().toISOString(),
    };
  }
  const cleanBase = liveApiBaseUrl(apiBaseUrl);
  return fetchJsonWithTimeout<HealthResponse>(`${cleanBase}/health`, { method: 'GET' }, 5000);
}

/**
 * Applies QA / edge-case simulations when requested in Mock mode so every
 * Definition-of-Done state (loading, empty, partial-data, error) is verifiable.
 */
function applySimulatedState(
  base: PlanResponse,
  req: PlanRequest,
  simulatedState: SimulatedState
): PlanResponse {
  if (simulatedState === 'empty') {
    return {
      results: [],
      recommendation: {
        departure: null,
        routeId: null,
        routeName: null,
        reason: 'No route alternatives returned for the selected origin/destination.',
        explanation:
          'The routing provider returned zero traversable corridors for these coordinates. Try selecting a known Delhi–Agra corridor point or switching to Historical Replay.',
      },
      advice: 'postpone_or_reassess',
      quality: {
        weatherCoveragePct: 0,
        confidence: 'low',
        forecastLeadHours: 0,
        dataAsOf: base.quality.dataAsOf,
        missingSegmentsCount: 0,
        totalSegmentsCount: 0,
        warnings: ['Zero route alternatives available for comparison.'],
      },
    };
  }

  if (simulatedState === 'partial') {
    // Inject unavailable/stale segments + fallback proxy to verify partial-data rendering
    let missingCount = 0;
    let totalCount = 0;
    const patchedResults = base.results.map((dep) => {
      const patchedRoutes = dep.routes.map((route) => {
        const patchedSegments = route.segments.map((seg, idx) => {
          totalCount++;
          if (idx === 3 || idx === 5) {
            missingCount++;
            return {
              ...seg,
              visibilityM: null,
              level: 'unknown' as const,
              fogWeight: null,
              dataSource: 'unavailable',
              dataAgeMin: null,
            };
          }
          if (idx === 4) {
            const fallback = {
              used: true,
              humidityPct: 96,
              tempC: 8.1,
              dewPointC: 7.5,
              windMs: 1.4,
              note: 'Direct visibility missing; cautious fog-likelihood proxy used.',
            };
            const classified = classifyVisibility(null, fallback, false);
            return {
              ...seg,
              visibilityM: null,
              level: classified.level,
              fogWeight: classified.fogWeight,
              fallbackSignal: fallback,
              dataSource: 'open-meteo-fallback-proxy',
              dataAgeMin: 48,
            };
          }
          return seg;
        });

        const recomputed = computeRouteMetrics(
          patchedSegments,
          route.durationMin,
          req.preferences,
          route.minorRoadPenaltyMin ?? 0
        );
        return {
          ...route,
          ...recomputed,
          segments: patchedSegments,
        };
      });
      return { ...dep, routes: patchedRoutes };
    });

    const coveragePct =
      totalCount > 0 ? Math.round(((totalCount - missingCount) / totalCount) * 100) : 0;
    const bestFog = patchedResults[0]?.routes[0]?.fogMinutes ?? null;
    const { advice } = evaluatePostponeAdvice(bestFog, coveragePct, req.preferences);

    return {
      ...base,
      results: patchedResults,
      advice,
      quality: {
        ...base.quality,
        weatherCoveragePct: coveragePct,
        confidence: 'low',
        missingSegmentsCount: missingCount,
        totalSegmentsCount: totalCount,
        warnings: [
          `${missingCount} segment evaluations across departure windows had missing or stale visibility and are marked Unknown (never treated as clear).`,
          'Fallback humidity/dew-point fog-likelihood proxy used where direct visibility was unavailable; confidence downgraded to Low.',
        ],
      },
    };
  }

  return base;
}

export async function fetchTripPlan(params: {
  request: PlanRequest;
  mode: DataSourceMode;
  apiBaseUrl: string;
  simulatedState?: SimulatedState;
  scenarioOverride?: 'optimal_later' | 'severe_postpone' | 'partial_coverage';
}): Promise<PlanResponse> {
  const { request, mode, apiBaseUrl, simulatedState = 'normal', scenarioOverride } = params;

  const validationError = validatePlanRequest(request);
  if (validationError) {
    throw new ApiError(validationError, 'VALIDATION_ERROR', 400);
  }

  if (simulatedState === 'error') {
    await new Promise((r) => setTimeout(r, 350));
    throw new ApiError(
      'Simulated upstream weather timeout (504 Gateway Timeout): Open-Meteo or Amazon Location did not respond in time. Never substituting stale data.',
      'SIMULATED_TIMEOUT',
      504
    );
  }

  if (mode === 'live') {
    const cleanBase = liveApiBaseUrl(apiBaseUrl);
    return fetchJsonWithTimeout<PlanResponse>(
      `${cleanBase}/plan`,
      {
        method: 'POST',
        body: JSON.stringify(request),
      },
      35000
    );
  }

  // Mock contract mode with realistic latency
  await new Promise((r) => setTimeout(r, simulatedState === 'loading' ? 1200 : 240));
  const generated = buildPlanResponse(request, {
    scenarioType: scenarioOverride ?? 'optimal_later',
    isHistoricalReplay: false,
  });
  return applySimulatedState(generated, request, simulatedState);
}

export async function fetchReplayScenario(params: {
  scenarioId: string;
  mode: DataSourceMode;
  apiBaseUrl: string;
}): Promise<PlanResponse> {
  const { scenarioId, mode, apiBaseUrl } = params;
  if (mode === 'live') {
    const cleanBase = liveApiBaseUrl(apiBaseUrl);
    return fetchJsonWithTimeout<PlanResponse>(
      `${cleanBase}/replay`,
      {
        method: 'POST',
        body: JSON.stringify({ scenarioId }),
      },
      35000
    );
  }
  await new Promise((r) => setTimeout(r, 200));
  return buildReplayResponse(scenarioId);
}

export async function fetchVoiceSummary(params: {
  text: string;
  language?: 'hi-IN' | 'en-IN';
  mode: DataSourceMode;
  apiBaseUrl: string;
}): Promise<VoiceResponse> {
  const { text, language = 'hi-IN', mode, apiBaseUrl } = params;
  if (mode === 'mock') {
    return {
      audioBase64: '',
      contentType: 'audio/mpeg',
      voiceId: 'Aditi',
      languageCode: language,
      provider: 'mock-text-only',
    };
  }
  const cleanBase = liveApiBaseUrl(apiBaseUrl);
  return fetchJsonWithTimeout<VoiceResponse>(
    `${cleanBase}/voice`,
    {
      method: 'POST',
      body: JSON.stringify({ text, language }),
    },
    15000
  );
}

export function getValidationReport(): ValidationReport {
  return validationReport as ValidationReport;
}
