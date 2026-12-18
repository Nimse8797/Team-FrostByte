import { useCallback, useEffect, useState } from 'react';
import type {
  AppView,
  DataSourceMode,
  HealthResponse,
  PlanRequest,
  PlanResponse,
  SimulatedState,
} from './types/fogwindow';
import { createDefaultPlanRequest } from './mocks/mockGenerator';
import { REPLAY_PRESETS } from './mocks/corridorData';
import {
  ApiError,
  checkHealth,
  fetchReplayScenario,
  fetchTripPlan,
  getDefaultApiBaseUrl,
  getValidationReport,
} from './services/api';
import { formatIstTime } from './utils/fogClassifier';
import { TopNav } from './components/TopNav';
import { TripForm } from './components/TripForm';
import { RecommendationBanner } from './components/RecommendationBanner';
import { RouteMap } from './components/RouteMap';
import { DepartureChart } from './components/DepartureChart';
import { RouteCards } from './components/RouteCards';
import { SegmentTimeline } from './components/SegmentTimeline';
import { ConfidenceFreshnessPanel } from './components/ConfidenceFreshnessPanel';
import { ReplayView } from './components/ReplayView';
import { ValidationView } from './components/ValidationView';
import { ApiConfigModal } from './components/ApiConfigModal';
import {
  EmptyRoutesState,
  ErrorStateBanner,
  PlannerLoadingSkeleton,
} from './components/StateViews';

export function App() {
  const [activeView, setActiveView] = useState<AppView>('planner');
  const [dataMode, setDataMode] = useState<DataSourceMode>('mock');
  const [apiBaseUrl, setApiBaseUrl] = useState<string>(getDefaultApiBaseUrl);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [simulatedState, setSimulatedState] = useState<SimulatedState>('normal');
  const [apiModalOpen, setApiModalOpen] = useState(false);

  // Planner state
  const [planRequest, setPlanRequest] = useState<PlanRequest>(() => createDefaultPlanRequest());
  const [scenarioPreset, setScenarioPreset] = useState<
    'optimal_later' | 'severe_postpone' | 'partial_coverage'
  >('optimal_later');
  const [planResponse, setPlanResponse] = useState<PlanResponse | null>(null);
  const [loadingPlan, setLoadingPlan] = useState(true);
  const [planError, setPlanError] = useState<{ message: string; code?: string } | null>(null);

  const [selectedDeparture, setSelectedDeparture] = useState<string>('');
  const [selectedRouteId, setSelectedRouteId] = useState<string>('r1');
  const [selectedSegmentId, setSelectedSegmentId] = useState<string | null>(null);

  // Replay state
  const [replayScenarioId, setReplayScenarioId] = useState<string>(
    REPLAY_PRESETS[0].meta.scenarioId
  );
  const [replayPlan, setReplayPlan] = useState<PlanResponse | null>(null);
  const [loadingReplay, setLoadingReplay] = useState(false);
  const [replayError, setReplayError] = useState<{ message: string; code?: string } | null>(null);
  const [replayDeparture, setReplayDeparture] = useState<string>('');
  const [replayRouteId, setReplayRouteId] = useState<string>('r1');
  const [replaySegmentId, setReplaySegmentId] = useState<string | null>(null);

  // Share button feedback
  const [shareCopied, setShareCopied] = useState(false);

  const syncSelectionFromPlan = useCallback((res: PlanResponse, isReplay: boolean) => {
    const firstDep = res.recommendation.departure ?? res.results[0]?.departure ?? '';
    const firstRoute = res.recommendation.routeId ?? res.results[0]?.routes[0]?.routeId ?? 'r1';
    if (isReplay) {
      setReplayDeparture(firstDep);
      setReplayRouteId(firstRoute);
      setReplaySegmentId(null);
    } else {
      setSelectedDeparture(firstDep);
      setSelectedRouteId(firstRoute);
      setSelectedSegmentId(null);
    }
  }, []);

  const runPlanner = useCallback(
    async (
      req: PlanRequest,
      mode: DataSourceMode,
      baseUrl: string,
      simState: SimulatedState,
      preset: 'optimal_later' | 'severe_postpone' | 'partial_coverage'
    ) => {
      setLoadingPlan(true);
      setPlanError(null);
      try {
        const res = await fetchTripPlan({
          request: req,
          mode,
          apiBaseUrl: baseUrl,
          simulatedState: simState,
          scenarioOverride: preset,
        });
        setPlanResponse(res);
        syncSelectionFromPlan(res, false);
      } catch (err) {
        if (err instanceof ApiError) {
          setPlanError({ message: err.message, code: err.code });
        } else {
          setPlanError({ message: 'Unexpected error while evaluating routes.' });
        }
      } finally {
        setLoadingPlan(false);
      }
    },
    [syncSelectionFromPlan]
  );

  const runReplay = useCallback(
    async (scenarioId: string, mode: DataSourceMode, baseUrl: string) => {
      setLoadingReplay(true);
      setReplayError(null);
      try {
        const res = await fetchReplayScenario({
          scenarioId,
          mode,
          apiBaseUrl: baseUrl,
        });
        setReplayPlan(res);
        syncSelectionFromPlan(res, true);
      } catch (err) {
        if (err instanceof ApiError) {
          setReplayError({ message: err.message, code: err.code });
        } else {
          setReplayError({ message: 'Unexpected error while loading replay scenario.' });
        }
      } finally {
        setLoadingReplay(false);
      }
    },
    [syncSelectionFromPlan]
  );

  // Initial load
  useEffect(() => {
    void checkHealth(dataMode, apiBaseUrl).then(setHealth).catch(() => setHealth(null));
    void runPlanner(planRequest, dataMode, apiBaseUrl, simulatedState, scenarioPreset);
    void runReplay(replayScenarioId, dataMode, apiBaseUrl);
    // Run once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleTestHealth = async (mode: DataSourceMode, url: string) => {
    try {
      const h = await checkHealth(mode, url);
      setHealth(h);
    } catch {
      setHealth({
        status: 'degraded',
        version: 'unreachable',
        service: 'api-gateway',
        timestamp: new Date().toISOString(),
      });
    }
  };

  const handleApplyApiConfig = (
    nextMode: DataSourceMode,
    nextUrl: string,
    nextSim: SimulatedState
  ) => {
    setDataMode(nextMode);
    setApiBaseUrl(nextUrl);
    setSimulatedState(nextSim);
    void handleTestHealth(nextMode, nextUrl);
    void runPlanner(planRequest, nextMode, nextUrl, nextSim, scenarioPreset);
    void runReplay(replayScenarioId, nextMode, nextUrl);
  };

  const handleShareSummary = async () => {
    const activePlan = activeView === 'replay' ? replayPlan : planResponse;
    if (!activePlan) return;
    const prefix = activePlan.isHistoricalReplay ? '[HISTORICAL REPLAY / DEMO DATA] ' : '';
    const summaryText =
      activePlan.advice === 'postpone_or_reassess'
        ? `${prefix}FogWindow Advisory (${planRequest.origin.label} → ${planRequest.destination.label}): Postpone or reassess later. Reason: ${activePlan.recommendation.reason}. Confidence: ${activePlan.quality.confidence} (${activePlan.quality.weatherCoveragePct}% coverage). Conditions may change.`
        : `${prefix}FogWindow Summary (${planRequest.origin.label} → ${planRequest.destination.label}): Recommended departure ${formatIstTime(
            activePlan.recommendation.departure
          )} via ${activePlan.recommendation.routeName}. ${activePlan.recommendation.reason}. Forecast conditions may change (not a guaranteed ETA).`;

    try {
      await navigator.clipboard.writeText(summaryText);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2200);
    } catch {
      setShareCopied(false);
    }
  };

  const activeDepResult =
    planResponse?.results.find((r) => r.departure === selectedDeparture) ??
    planResponse?.results[0];
  const activeRoutes = activeDepResult?.routes ?? [];
  const activeRoute =
    activeRoutes.find((r) => r.routeId === selectedRouteId) ?? activeRoutes[0] ?? null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <TopNav
        activeView={activeView}
        onChangeView={setActiveView}
        dataMode={dataMode}
        health={health}
        simulatedState={simulatedState}
        onOpenApiModal={() => setApiModalOpen(true)}
        onShareSummary={() => void handleShareSummary()}
        shareCopied={shareCopied}
      />

      <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:py-6">
        {activeView === 'planner' && (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left Sidebar: Trip Controls */}
            <aside className="space-y-4 lg:col-span-4 xl:col-span-3">
              <div className="lg:sticky lg:top-20 space-y-4">
                <TripForm
                  request={planRequest}
                  loading={loadingPlan}
                  activeScenarioPreset={scenarioPreset}
                  onSelectScenarioPreset={(preset) => {
                    setScenarioPreset(preset);
                    setSimulatedState('normal');
                    void runPlanner(planRequest, dataMode, apiBaseUrl, 'normal', preset);
                  }}
                  onSubmit={(nextReq, preset) => {
                    const effectivePreset = preset ?? scenarioPreset;
                    setPlanRequest(nextReq);
                    void runPlanner(nextReq, dataMode, apiBaseUrl, simulatedState, effectivePreset);
                  }}
                />

                {/* Concise Scoring Explainer */}
                <div className="rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-600 shadow-sm">
                  <h3 className="font-bold text-slate-800">How FogWindow Evaluates Trips</h3>
                  <ul className="mt-2 space-y-1.5 leading-relaxed">
                    <li>
                      • Samples corridor every 5–25 km and estimates{' '}
                      <strong>arrival time</strong> at each segment.
                    </li>
                    <li>
                      • Weights visibility: Dense (&lt;200m: 1.0), Moderate (200–499m: 0.7), Light
                      (500–999m: 0.3), Clear (0.0).
                    </li>
                    <li>
                      • Never marks a route &ldquo;safe&rdquo;; advises{' '}
                      <strong>Postpone</strong> if all windows exceed your threshold.
                    </li>
                  </ul>
                </div>
              </div>
            </aside>

            {/* Main Content: Results, Map, Chart, Cards, Timeline */}
            <section className="space-y-5 lg:col-span-8 xl:col-span-9">
              {loadingPlan ? (
                <PlannerLoadingSkeleton />
              ) : planError ? (
                <ErrorStateBanner
                  errorMessage={planError.message}
                  errorCode={planError.code}
                  isLiveMode={dataMode === 'live'}
                  onRetry={() =>
                    void runPlanner(
                      planRequest,
                      dataMode,
                      apiBaseUrl,
                      simulatedState,
                      scenarioPreset
                    )
                  }
                  onSwitchToMock={() => {
                    setDataMode('mock');
                    setSimulatedState('normal');
                    void runPlanner(planRequest, 'mock', apiBaseUrl, 'normal', scenarioPreset);
                  }}
                />
              ) : !planResponse || planResponse.results.length === 0 ? (
                <EmptyRoutesState
                  message={
                    planResponse?.recommendation.explanation ??
                    'No route alternatives returned for this corridor.'
                  }
                  onReset={() => {
                    const freshRequest = createDefaultPlanRequest();
                    setSimulatedState('normal');
                    setPlanRequest(freshRequest);
                    void runPlanner(
                      freshRequest,
                      dataMode,
                      apiBaseUrl,
                      'normal',
                      'optimal_later'
                    );
                  }}
                />
              ) : (
                <>
                  <RecommendationBanner
                    plan={planResponse}
                    onSelectRecommended={(dep, rId) => {
                      setSelectedDeparture(dep);
                      setSelectedRouteId(rId);
                      setSelectedSegmentId(null);
                    }}
                    onOpenReplay={() => setActiveView('replay')}
                  />

                  <RouteMap
                    routes={activeRoutes}
                    selectedRouteId={activeRoute?.routeId ?? 'r1'}
                    selectedDeparture={activeDepResult?.departure ?? ''}
                    selectedSegmentId={selectedSegmentId}
                    onSelectRoute={(rId) => {
                      setSelectedRouteId(rId);
                      setSelectedSegmentId(null);
                    }}
                    onSelectSegment={(segId) => setSelectedSegmentId(segId)}
                  />

                  <DepartureChart
                    results={planResponse.results}
                    selectedDeparture={activeDepResult?.departure ?? ''}
                    maxExposureThresholdMin={planRequest.preferences.maxExposureMinutes}
                    recommendedDeparture={planResponse.recommendation.departure}
                    onSelectDeparture={(dep) => {
                      setSelectedDeparture(dep);
                      setSelectedSegmentId(null);
                    }}
                  />

                  <RouteCards
                    routes={activeRoutes}
                    selectedDeparture={activeDepResult?.departure ?? ''}
                    selectedRouteId={activeRoute?.routeId ?? 'r1'}
                    recommendedRouteId={planResponse.recommendation.routeId}
                    recommendedDeparture={planResponse.recommendation.departure}
                    alphaSlowdown={planRequest.preferences.alphaSlowdown}
                    maxExposureThresholdMin={planRequest.preferences.maxExposureMinutes}
                    onSelectRoute={(rId) => {
                      setSelectedRouteId(rId);
                      setSelectedSegmentId(null);
                    }}
                  />

                  {activeRoute && (
                    <SegmentTimeline
                      route={activeRoute}
                      selectedSegmentId={selectedSegmentId}
                      onSelectSegment={(segId) => setSelectedSegmentId(segId)}
                    />
                  )}

                  <ConfidenceFreshnessPanel quality={planResponse.quality} />
                </>
              )}
            </section>
          </div>
        )}

        {activeView === 'replay' && (
          <ReplayView
            activeScenarioId={replayScenarioId}
            replayPlan={replayPlan}
            loading={loadingReplay}
            error={replayError}
            isLiveMode={dataMode === 'live'}
            selectedDeparture={replayDeparture}
            selectedRouteId={replayRouteId}
            selectedSegmentId={replaySegmentId}
            onSelectScenario={(id) => {
              setReplayScenarioId(id);
              void runReplay(id, dataMode, apiBaseUrl);
            }}
            onRetry={() => void runReplay(replayScenarioId, dataMode, apiBaseUrl)}
            onSwitchToMock={() => {
              setDataMode('mock');
              void runReplay(replayScenarioId, 'mock', apiBaseUrl);
            }}
            onSelectDeparture={(dep) => {
              setReplayDeparture(dep);
              setReplaySegmentId(null);
            }}
            onSelectRoute={(rId) => {
              setReplayRouteId(rId);
              setReplaySegmentId(null);
            }}
            onSelectSegment={(segId) => setReplaySegmentId(segId)}
          />
        )}

        {activeView === 'validation' && <ValidationView report={getValidationReport()} />}
      </main>

      <footer className="mt-10 border-t border-slate-200 bg-white py-5 text-xs text-slate-500">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-2 px-4 sm:flex-row sm:items-center sm:px-6">
          <p>
            <strong>FogWindow (Winter SafeRoute)</strong> · AWS Winter Hacks 2026 · Member 2
            Frontend
          </p>
          <p>
            Data attribution: Open-Meteo Forecast API · Airport METAR (IEM) · Map tiles &copy;
            OpenStreetMap / CARTO · Heuristic classifier only
          </p>
        </div>
      </footer>

      <ApiConfigModal
        isOpen={apiModalOpen}
        onClose={() => setApiModalOpen(false)}
        dataMode={dataMode}
        apiBaseUrl={apiBaseUrl}
        health={health}
        simulatedState={simulatedState}
        onApplyConfig={handleApplyApiConfig}
        onTestHealth={handleTestHealth}
      />
    </div>
  );
}

export default App;
