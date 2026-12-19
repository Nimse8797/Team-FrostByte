import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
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
  getDefaultDataMode,
  getValidationReport,
} from './services/api';
import { formatIstTime } from './utils/fogClassifier';
import { SnowfallOverlay } from './components/SnowfallOverlay';
import { SidebarNav } from './components/SidebarNav';
import { SegmentInspector } from './components/SegmentInspector';
import { TopNav } from './components/TopNav';
import { RecommendationBanner } from './components/RecommendationBanner';
import { RouteMap, type MapZoomRequest } from './components/RouteMap';
import { DepartureChart } from './components/DepartureChart';
import { RouteCards } from './components/RouteCards';
import { SegmentTimeline } from './components/SegmentTimeline';
import { ConfidenceFreshnessPanel } from './components/ConfidenceFreshnessPanel';
import { ApiConfigModal } from './components/ApiConfigModal';

const ReplayView = lazy(() =>
  import('./components/ReplayView').then((m) => ({ default: m.ReplayView }))
);
const ValidationView = lazy(() =>
  import('./components/ValidationView').then((m) => ({ default: m.ValidationView }))
);
import {
  EmptyRoutesState,
  ErrorStateBanner,
  PlannerLoadingSkeleton,
} from './components/StateViews';

export function App() {
  const [activeView, setActiveView] = useState<AppView>('planner');
  const [dataMode, setDataMode] = useState<DataSourceMode>(getDefaultDataMode);
  const [apiBaseUrl, setApiBaseUrl] = useState<string>(getDefaultApiBaseUrl);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [simulatedState, setSimulatedState] = useState<SimulatedState>('normal');
  const [apiModalOpen, setApiModalOpen] = useState(false);

  // Layout & zoom states
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [zoomRequest, setZoomRequest] = useState<MapZoomRequest | null>(null);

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

  const triggerZoom = useCallback(
    (target: 'overview' | 'peak' | 'segment', segmentId?: string) => {
      setZoomRequest((prev) => ({
        target,
        segmentId,
        nonce: (prev?.nonce ?? 0) + 1,
      }));
    },
    []
  );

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

  useEffect(() => {
    void checkHealth(dataMode, apiBaseUrl).then(setHealth).catch(() => setHealth(null));
    void runPlanner(planRequest, dataMode, apiBaseUrl, simulatedState, scenarioPreset);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Lazy-fetch replay only when the user actually opens Historical Replay
  useEffect(() => {
    if (activeView === 'replay' && !replayPlan && !loadingReplay && !replayError) {
      void runReplay(replayScenarioId, dataMode, apiBaseUrl);
    }
  }, [
    activeView,
    replayPlan,
    loadingReplay,
    replayError,
    replayScenarioId,
    dataMode,
    apiBaseUrl,
    runReplay,
  ]);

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
    setReplayPlan(null);
    setReplayError(null);
    if (activeView === 'replay') {
      void runReplay(replayScenarioId, nextMode, nextUrl);
    }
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

  const activeReplayDep =
    replayPlan?.results.find((r) => r.departure === replayDeparture) ?? replayPlan?.results[0];
  const activeReplayRoutes = activeReplayDep?.routes ?? [];
  const activeReplayRoute =
    activeReplayRoutes.find((r) => r.routeId === replayRouteId) ?? activeReplayRoutes[0] ?? null;

  const inspectorRoute = activeView === 'replay' ? activeReplayRoute : activeRoute;
  const inspectorSegmentId = activeView === 'replay' ? replaySegmentId : selectedSegmentId;

  return (
    <div className="alpine-canvas relative flex min-h-screen text-[#161D1C]">
      <SnowfallOverlay />

      <SidebarNav
        activeView={activeView}
        onChangeView={(v) => {
          setActiveView(v);
          triggerZoom('overview');
        }}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileMenuOpen}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        onCloseMobile={() => setMobileMenuOpen(false)}
        request={planRequest}
        loadingPlan={loadingPlan}
        activeScenarioPreset={scenarioPreset}
        onSelectScenarioPreset={(preset) => {
          setScenarioPreset(preset);
          setSimulatedState('normal');
          void runPlanner(planRequest, dataMode, apiBaseUrl, 'normal', preset);
        }}
        onSubmitPlan={(nextReq, preset) => {
          const effectivePreset = preset ?? scenarioPreset;
          setPlanRequest(nextReq);
          void runPlanner(nextReq, dataMode, apiBaseUrl, simulatedState, effectivePreset);
        }}
        departureResults={planResponse?.results ?? []}
        selectedDeparture={activeDepResult?.departure ?? ''}
        recommendedDeparture={planResponse?.recommendation.departure ?? null}
        onSelectDeparture={(dep) => {
          setSelectedDeparture(dep);
          setSelectedSegmentId(null);
        }}
        dataMode={dataMode}
        health={health}
        simulatedState={simulatedState}
        onOpenApiModal={() => setApiModalOpen(true)}
        onShareSummary={() => void handleShareSummary()}
        shareCopied={shareCopied}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopNav
          activeView={activeView}
          originLabel={planRequest.origin.label}
          destinationLabel={planRequest.destination.label}
          inspectorOpen={inspectorOpen}
          onToggleMobileMenu={() => setMobileMenuOpen(true)}
          onToggleInspector={() => setInspectorOpen((o) => !o)}
        />

        <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 sm:px-8">
          {activeView === 'planner' && (
            <div className="space-y-6">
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
                      triggerZoom('overview');
                    }}
                    onOpenReplay={() => setActiveView('replay')}
                  />

                  <RouteMap
                    routes={activeRoutes}
                    selectedRouteId={activeRoute?.routeId ?? 'r1'}
                    selectedDeparture={activeDepResult?.departure ?? ''}
                    selectedSegmentId={selectedSegmentId}
                    zoomRequest={zoomRequest}
                    onSelectRoute={(rId) => {
                      setSelectedRouteId(rId);
                      setSelectedSegmentId(null);
                      triggerZoom('overview');
                    }}
                    onSelectSegment={(segId) => {
                      setSelectedSegmentId(segId);
                      triggerZoom('segment', segId);
                    }}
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
                      triggerZoom('overview');
                    }}
                  />

                  {activeRoute && (
                    <SegmentTimeline
                      route={activeRoute}
                      selectedSegmentId={selectedSegmentId}
                      onSelectSegment={(segId) => {
                        setSelectedSegmentId(segId);
                        triggerZoom('segment', segId);
                      }}
                    />
                  )}

                  <ConfidenceFreshnessPanel quality={planResponse.quality} />
                </>
              )}
            </div>
          )}

          {activeView === 'replay' && (
            <Suspense fallback={<PlannerLoadingSkeleton />}>
              <ReplayView
                activeScenarioId={replayScenarioId}
                replayPlan={replayPlan}
                loading={loadingReplay}
                error={replayError}
                isLiveMode={dataMode === 'live'}
                selectedDeparture={replayDeparture}
                selectedRouteId={replayRouteId}
                selectedSegmentId={replaySegmentId}
                zoomRequest={zoomRequest}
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
                  triggerZoom('overview');
                }}
                onSelectSegment={(segId) => {
                  setReplaySegmentId(segId);
                  triggerZoom('segment', segId);
                }}
              />
            </Suspense>
          )}

          {activeView === 'validation' && (
            <Suspense fallback={<PlannerLoadingSkeleton />}>
              <ValidationView report={getValidationReport()} />
            </Suspense>
          )}
        </main>

        <footer className="border-t border-[#C3C7C5]/80 bg-[#F6F8F7] py-4 text-xs text-[#56615F]">
          <div className="mx-auto flex max-w-[1360px] flex-col items-start justify-between gap-2 px-4 sm:flex-row sm:items-center sm:px-8">
            <p>
              <strong className="font-medium text-[#161D1C]">FogWindow (Winter SafeRoute)</strong> ·
              AWS Winter Hacks 2026
            </p>
            <p>
              Data attribution: Open-Meteo (CC BY 4.0) · Airport METAR (IEM) · Map tiles &copy;
              OpenStreetMap contributors
            </p>
          </div>
        </footer>
      </div>

      {activeView !== 'validation' && (
        <SegmentInspector
          route={inspectorRoute}
          selectedSegmentId={inspectorSegmentId}
          open={inspectorOpen}
          onToggleOpen={() => setInspectorOpen(false)}
          onSelectAndZoomSegment={(segId) => {
            if (activeView === 'replay') {
              setReplaySegmentId(segId);
            } else {
              setSelectedSegmentId(segId);
            }
            triggerZoom('segment', segId);
          }}
        />
      )}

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
