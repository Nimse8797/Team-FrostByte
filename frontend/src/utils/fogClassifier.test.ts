import { describe, expect, it } from 'vitest';
import {
  classifyVisibility,
  computeRouteMetrics,
  evaluatePostponeAdvice,
} from './fogClassifier';
import {
  buildPlanResponse,
  createDefaultPlanRequest,
  DEFAULT_PLAN_REQUEST,
  getIstDateString,
} from '../mocks/mockGenerator';

describe('FogWindow deterministic heuristic & contract tests', () => {
  it('classifies visibility bands according to Section 3 thresholds', () => {
    expect(classifyVisibility(150)).toEqual({ level: 'dense', fogWeight: 1.0 });
    expect(classifyVisibility(200)).toEqual({ level: 'moderate', fogWeight: 0.7 });
    expect(classifyVisibility(499)).toEqual({ level: 'moderate', fogWeight: 0.7 });
    expect(classifyVisibility(500)).toEqual({ level: 'light', fogWeight: 0.3 });
    expect(classifyVisibility(1000)).toEqual({ level: 'clear', fogWeight: 0.0 });
  });

  it('never treats unavailable or stale visibility as clear', () => {
    expect(classifyVisibility(null)).toEqual({ level: 'unknown', fogWeight: null });
    expect(classifyVisibility(1500, undefined, true)).toEqual({
      level: 'unknown',
      fogWeight: null,
    });
  });

  it('triggers cautious fallback signal only when RH>=95%, dewpoint diff<=1°C, wind<2 m/s', () => {
    const res = classifyVisibility(null, {
      used: true,
      humidityPct: 97,
      tempC: 7.4,
      dewPointC: 6.9,
      windMs: 1.2,
      note: 'Proxy',
    });
    expect(res).toEqual({ level: 'moderate', fogWeight: 0.7 });
  });

  it('advises postpone_or_reassess when coverage is below minimum or exposure exceeds threshold', () => {
    expect(evaluatePostponeAdvice(50, 95, DEFAULT_PLAN_REQUEST.preferences).advice).toBe(
      'postpone_or_reassess'
    );
    expect(evaluatePostponeAdvice(20, 60, DEFAULT_PLAN_REQUEST.preferences).advice).toBe(
      'postpone_or_reassess'
    );
    expect(evaluatePostponeAdvice(20, 95, DEFAULT_PLAN_REQUEST.preferences).advice).toBe(
      'proceed_with_care'
    );
  });

  it('bounds Fog Avoidance Score to 0-100 and computes fog-adjusted estimate', () => {
    const res = computeRouteMetrics(
      [
        {
          segmentId: 's1',
          segmentName: 'Test',
          coordinates: [
            [28.6, 77.2],
            [28.5, 77.3],
          ],
          samplePoint: [28.55, 77.25],
          distanceKm: 20,
          travelMin: 30,
          estimatedArrival: '2026-12-18T05:30:00+05:30',
          visibilityM: 150,
          level: 'dense',
          fogWeight: 1.0,
          dataSource: 'open-meteo-hourly',
          dataAgeMin: 10,
        },
      ],
      60,
      DEFAULT_PLAN_REQUEST.preferences
    );
    expect(res.fogMinutes).toBe(30);
    expect(res.fogAdjustedMin).toBe(72); // 60 + 0.4 * 30
    expect(res.fogAvoidanceScore).toBe(50);
    expect(res.peakSegmentLevel).toBe('dense');
  });

  it('generates at least 3 departure times and respects postpone scenarios', () => {
    const plan = buildPlanResponse(DEFAULT_PLAN_REQUEST, {
      scenarioType: 'severe_postpone',
    });
    expect(plan.results.length).toBeGreaterThanOrEqual(3);
    expect(plan.advice).toBe('postpone_or_reassess');
    expect(plan.recommendation.departure).toBeNull();
  });

  it('computes default trip date dynamically in IST within backend forecast bounds', () => {
    const dec19MorningUtc = Date.parse('2026-12-19T00:00:00Z'); // 05:30 IST on 19 Dec
    expect(getIstDateString(1, dec19MorningUtc)).toBe('2026-12-20');
    const req = createDefaultPlanRequest(dec19MorningUtc);
    expect(req.departureWindow.startIso).toBe('2026-12-20T05:00:00+05:30');
    expect(req.departureWindow.endIso).toBe('2026-12-20T08:00:00+05:30');
  });
});
