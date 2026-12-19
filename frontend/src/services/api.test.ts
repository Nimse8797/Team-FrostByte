import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  checkHealth,
  fetchReplayScenario,
  fetchTripPlan,
  fetchVoiceSummary,
  getDefaultDataMode,
} from './api';
import { DEFAULT_PLAN_REQUEST } from '../mocks/mockGenerator';

function mockHangingFetch() {
  vi.stubGlobal(
    'fetch',
    vi.fn(
      (_url: unknown, init: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'));
          });
        })
    )
  );
}

describe('live API timeouts', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mockHangingFetch();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('keeps health timeout at 5 seconds', async () => {
    const promise = checkHealth('live', 'https://api.example');
    const assertion = expect(promise).rejects.toMatchObject({
      code: 'TIMEOUT',
      message: 'API request timed out after 5 seconds.',
    });
    await vi.advanceTimersByTimeAsync(5000);
    await assertion;
    expect(fetch).toHaveBeenCalledWith(
      'https://api.example/health',
      expect.objectContaining({ method: 'GET' })
    );
  });

  it('uses a 35 second timeout for plan', async () => {
    const promise = fetchTripPlan({
      request: DEFAULT_PLAN_REQUEST,
      mode: 'live',
      apiBaseUrl: 'https://api.example',
    });
    const assertion = expect(promise).rejects.toMatchObject({
      code: 'TIMEOUT',
      message: 'API request timed out after 35 seconds.',
    });
    await vi.advanceTimersByTimeAsync(35000);
    await assertion;
    expect(fetch).toHaveBeenCalledWith(
      'https://api.example/plan',
      expect.objectContaining({ method: 'POST' })
    );
  });

  it('uses a 35 second timeout for replay', async () => {
    const promise = fetchReplayScenario({
      scenarioId: 'test',
      mode: 'live',
      apiBaseUrl: 'https://api.example',
    });
    const assertion = expect(promise).rejects.toMatchObject({
      code: 'TIMEOUT',
      message: 'API request timed out after 35 seconds.',
    });
    await vi.advanceTimersByTimeAsync(35000);
    await assertion;
    expect(fetch).toHaveBeenCalledWith(
      'https://api.example/replay',
      expect.objectContaining({ method: 'POST' })
    );
  });

  it('does not send Content-Type on GET requests', async () => {
    const promise = checkHealth('live', 'https://api.example');
    const assertion = expect(promise).rejects.toMatchObject({ code: 'TIMEOUT' });
    await vi.advanceTimersByTimeAsync(5000);
    await assertion;
    const init = vi.mocked(fetch).mock.calls[0][1];
    expect(init?.headers).toEqual({});
  });

  it('reports a missing live URL consistently for health', async () => {
    await expect(checkHealth('live', '')).rejects.toMatchObject({ code: 'MISSING_API_URL' });
  });

  it('reports a missing live URL consistently for plan', async () => {
    await expect(
      fetchTripPlan({ request: DEFAULT_PLAN_REQUEST, mode: 'live', apiBaseUrl: '' })
    ).rejects.toMatchObject({ code: 'MISSING_API_URL' });
  });

  it('reports a missing live URL consistently for replay', async () => {
    await expect(
      fetchReplayScenario({ scenarioId: 'test', mode: 'live', apiBaseUrl: '' })
    ).rejects.toMatchObject({ code: 'MISSING_API_URL' });
  });

  it('reports a missing live URL consistently for voice', async () => {
    await expect(
      fetchVoiceSummary({ text: 'नमस्ते', mode: 'live', apiBaseUrl: '' })
    ).rejects.toMatchObject({ code: 'MISSING_API_URL' });
  });

  it('returns text-only marker in mock mode for voice without calling network', async () => {
    const res = await fetchVoiceSummary({ text: 'नमस्ते', mode: 'mock', apiBaseUrl: '' });
    expect(res.provider).toBe('mock-text-only');
    expect(res.audioBase64).toBe('');
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('getDefaultDataMode', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('defaults to live when VITE_API_BASE_URL is set', () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://api.example/Prod');
    vi.stubEnv('VITE_DEFAULT_DATA_MODE', '');
    expect(getDefaultDataMode()).toBe('live');
  });

  it('defaults to mock when VITE_API_BASE_URL is empty', () => {
    vi.stubEnv('VITE_API_BASE_URL', '');
    vi.stubEnv('VITE_DEFAULT_DATA_MODE', '');
    expect(getDefaultDataMode()).toBe('mock');
  });

  it('respects explicit VITE_DEFAULT_DATA_MODE override', () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://api.example/Prod');
    vi.stubEnv('VITE_DEFAULT_DATA_MODE', 'mock');
    expect(getDefaultDataMode()).toBe('mock');
  });
});
