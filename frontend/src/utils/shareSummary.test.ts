import { describe, expect, it } from 'vitest';
import { CORRIDOR_PLACES } from '../mocks/corridorData';
import { buildPlanResponse, DEFAULT_PLAN_REQUEST } from '../mocks/mockGenerator';
import { validatePlanRequest } from '../services/api';
import { isWithinCorridorBounds } from '../services/geocoding';
import { buildTripSummaryText, buildWhatsAppShareUrl } from './shareSummary';
import { base64ToAudioBlob, buildHindiTripSummary } from './voiceSummary';

describe('shareSummary & WhatsApp integration', () => {
  it('builds a clean summary without using the word "safe"', () => {
    const plan = buildPlanResponse(DEFAULT_PLAN_REQUEST, { scenarioType: 'optimal_later' });
    const text = buildTripSummaryText(plan, DEFAULT_PLAN_REQUEST);

    expect(text).toContain('*FogWindow Trip Summary*');
    expect(text).toContain('New Delhi -> Agra');
    expect(text).toContain('Suggested departure:');
    expect(text).toContain('not a guaranteed ETA');
    expect(text.toLowerCase()).not.toContain('safe');

    const waUrl = buildWhatsAppShareUrl(text);
    expect(waUrl.startsWith('https://wa.me/?text=')).toBe(true);
    expect(decodeURIComponent(waUrl.split('?text=')[1])).toBe(text);
  });

  it('includes historical replay disclaimer when sharing a replay scenario', () => {
    const plan = buildPlanResponse(DEFAULT_PLAN_REQUEST, {
      scenarioType: 'severe_postpone',
      isHistoricalReplay: true,
    });
    const text = buildTripSummaryText(plan, DEFAULT_PLAN_REQUEST);
    expect(text).toContain('[HISTORICAL REPLAY · DEMO DATA]');
    expect(text).toContain('Postpone or reassess later');
  });
});

describe('flexible corridor places & dynamic mock routes', () => {
  it('ensures every curated corridor hub falls inside backend validation bounds', () => {
    expect(CORRIDOR_PLACES.length).toBeGreaterThanOrEqual(20);
    for (const place of CORRIDOR_PLACES) {
      expect(isWithinCorridorBounds(place.lat, place.lng)).toBe(true);
    }
  });

  it('generates dynamic corridor routes for arbitrary origin/destination pairs in mock mode', () => {
    const meerut = CORRIDOR_PLACES.find((p) => p.label.includes('Meerut'))!;
    const aligarh = CORRIDOR_PLACES.find((p) => p.label.includes('Aligarh'))!;
    const customReq = {
      ...DEFAULT_PLAN_REQUEST,
      origin: meerut,
      destination: aligarh,
    };

    const plan = buildPlanResponse(customReq);
    expect(plan.results.length).toBeGreaterThanOrEqual(3);
    const firstRoute = plan.results[0].routes[0];
    expect(firstRoute.routeName).toContain('Meerut');
    expect(firstRoute.routeName).toContain('Aligarh');
    expect(firstRoute.segments[0].coordinates[0]).toEqual([meerut.lat, meerut.lng]);
    const lastSeg = firstRoute.segments[firstRoute.segments.length - 1];
    expect(lastSeg.coordinates[1]).toEqual([aligarh.lat, aligarh.lng]);
  });

  it('rejects identical origin and destination or out-of-corridor coordinates', () => {
    const sameErr = validatePlanRequest({
      ...DEFAULT_PLAN_REQUEST,
      destination: DEFAULT_PLAN_REQUEST.origin,
    });
    expect(sameErr).toContain('different locations');

    const boundsErr = validatePlanRequest({
      ...DEFAULT_PLAN_REQUEST,
      destination: { label: 'Mumbai', lat: 19.076, lng: 72.8777 },
    });
    expect(boundsErr).toContain('supported North India corridor');
  });
});

describe('Hindi Polly voice summary', () => {
  it('builds a concise Hindi summary without claiming any route is safe', () => {
    const plan = buildPlanResponse(DEFAULT_PLAN_REQUEST, { scenarioType: 'optimal_later' });
    const hindi = buildHindiTripSummary(plan, {
      originLabel: 'New Delhi',
      destinationLabel: 'Agra',
    });
    expect(hindi.length).toBeLessThanOrEqual(450);
    expect(hindi).toContain('New Delhi');
    expect(hindi).toContain('Agra');
    expect(hindi).toContain('मौसम की स्थिति बदल सकती है');
    expect(hindi).not.toContain('सुरक्षित');
    expect(hindi.toLowerCase()).not.toContain('safe');

    const postponePlan = buildPlanResponse(DEFAULT_PLAN_REQUEST, { scenarioType: 'severe_postpone' });
    const postponeHindi = buildHindiTripSummary(postponePlan);
    expect(postponeHindi).toContain('स्थगित');

    const replayPlan = buildPlanResponse(DEFAULT_PLAN_REQUEST, {
      scenarioType: 'optimal_later',
      isHistoricalReplay: true,
    });
    const replayHindi = buildHindiTripSummary(replayPlan);
    expect(replayHindi).toContain('यह ऐतिहासिक डेमो डेटा है');
    expect(replayHindi).not.toContain('सुरक्षित');
  });

  it('decodes base64 audio bytes into an audio/mpeg Blob', async () => {
    const blob = base64ToAudioBlob(btoa('ID3-test'), 'audio/mpeg');
    expect(blob.type).toBe('audio/mpeg');
    expect(blob.size).toBe(8);
  });
});
