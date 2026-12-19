import React from 'react';
import { History, PlayCircle } from 'lucide-react';
import type { PlanResponse } from '../types/fogwindow';
import { REPLAY_PRESETS } from '../mocks/corridorData';
import { RecommendationBanner } from './RecommendationBanner';
import { RouteMap, type MapZoomRequest } from './RouteMap';
import { DepartureChart } from './DepartureChart';
import { RouteCards } from './RouteCards';
import { SegmentTimeline } from './SegmentTimeline';
import { ConfidenceFreshnessPanel } from './ConfidenceFreshnessPanel';
import { ErrorStateBanner } from './StateViews';

interface ReplayViewProps {
  activeScenarioId: string;
  replayPlan: PlanResponse | null;
  loading: boolean;
  error: { message: string; code?: string } | null;
  isLiveMode: boolean;
  selectedDeparture: string;
  selectedRouteId: string;
  selectedSegmentId: string | null;
  zoomRequest?: MapZoomRequest | null;
  onSelectScenario: (scenarioId: string) => void;
  onRetry: () => void;
  onSwitchToMock: () => void;
  onSelectDeparture: (dep: string) => void;
  onSelectRoute: (routeId: string) => void;
  onSelectSegment: (segId: string) => void;
}

export const ReplayView: React.FC<ReplayViewProps> = ({
  activeScenarioId,
  replayPlan,
  loading,
  error,
  isLiveMode,
  selectedDeparture,
  selectedRouteId,
  selectedSegmentId,
  zoomRequest,
  onSelectScenario,
  onRetry,
  onSwitchToMock,
  onSelectDeparture,
  onSelectRoute,
  onSelectSegment,
}) => {
  const activePreset =
    REPLAY_PRESETS.find((p) => p.meta.scenarioId === activeScenarioId) ?? REPLAY_PRESETS[0];

  const activeDepResult =
    replayPlan?.results.find((r) => r.departure === selectedDeparture) ?? replayPlan?.results[0];
  const activeRoutes = activeDepResult?.routes ?? [];
  const activeRoute =
    activeRoutes.find((r) => r.routeId === selectedRouteId) ?? activeRoutes[0] ?? null;

  return (
    <div className="space-y-6 animate-zoom-in">
      <div className="rounded-xl border border-[#C3C7C5] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#E9ECEB] text-[#293230]">
              <History className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-lg font-semibold text-[#161D1C]">
                Historical fog morning replay (<code className="font-mono text-xs">POST /replay</code>)
              </h1>
              <p className="text-xs text-[#56615F]">
                Deterministic saved winter-fog datasets for reproducible walkthroughs
              </p>
            </div>
          </div>
          <span className="rounded-full bg-[#293230] px-3 py-1 text-xs font-medium text-white">
            Historical replay · Demo data
          </span>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {REPLAY_PRESETS.map((preset) => {
            const isSelected = preset.meta.scenarioId === activeScenarioId;
            const meta =
              replayPlan?.replayMeta?.scenarioId === preset.meta.scenarioId
                ? replayPlan.replayMeta
                : preset.meta;
            return (
              <button
                key={preset.meta.scenarioId}
                type="button"
                onClick={() => onSelectScenario(preset.meta.scenarioId)}
                className={`flex flex-col justify-between rounded-xl border p-4 text-left transition duration-100 ${
                  isSelected
                    ? 'border-[#293230] bg-[#F6F8F7] ring-1 ring-[#293230]'
                    : 'border-[#DFE3E1] bg-white hover:border-[#C3C7C5]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-medium text-[#56615F]">
                      {meta.dateLabel}
                    </span>
                    <PlayCircle
                      className={`h-4 w-4 ${isSelected ? 'text-[#293230]' : 'text-[#737876]'}`}
                    />
                  </div>
                  <h2 className="font-display mt-1.5 text-sm font-semibold text-[#161D1C]">
                    {meta.title}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#56615F]">{meta.description}</p>
                </div>
                <div className="mt-3 rounded-lg border border-[#DFE3E1] bg-[#F6F8F7] px-2.5 py-1.5 text-[11px] text-[#434846]">
                  <strong className="font-medium text-[#161D1C]">Expected:</strong>{' '}
                  {meta.expectedOutcome}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {error ? (
        <ErrorStateBanner
          errorMessage={error.message}
          errorCode={error.code}
          isLiveMode={isLiveMode}
          onRetry={onRetry}
          onSwitchToMock={onSwitchToMock}
        />
      ) : loading || !replayPlan ? (
        <div className="h-64 animate-pulse rounded-xl bg-[#E2E6E4]" />
      ) : (
        <div className="space-y-6">
          <RecommendationBanner
            plan={replayPlan}
            onSelectRecommended={(dep, rId) => {
              onSelectDeparture(dep);
              onSelectRoute(rId);
            }}
          />

          <RouteMap
            routes={activeRoutes}
            selectedRouteId={activeRoute?.routeId ?? 'r1'}
            selectedDeparture={activeDepResult?.departure ?? ''}
            selectedSegmentId={selectedSegmentId}
            zoomRequest={zoomRequest}
            onSelectRoute={onSelectRoute}
            onSelectSegment={onSelectSegment}
          />

          <DepartureChart
            results={replayPlan.results}
            selectedDeparture={activeDepResult?.departure ?? ''}
            maxExposureThresholdMin={activePreset.defaultThresholdMin}
            recommendedDeparture={replayPlan.recommendation.departure}
            onSelectDeparture={onSelectDeparture}
          />

          <RouteCards
            routes={activeRoutes}
            selectedDeparture={activeDepResult?.departure ?? ''}
            selectedRouteId={activeRoute?.routeId ?? 'r1'}
            recommendedRouteId={replayPlan.recommendation.routeId}
            recommendedDeparture={replayPlan.recommendation.departure}
            alphaSlowdown={0.4}
            maxExposureThresholdMin={activePreset.defaultThresholdMin}
            onSelectRoute={onSelectRoute}
          />

          {activeRoute && (
            <SegmentTimeline
              route={activeRoute}
              selectedSegmentId={selectedSegmentId}
              onSelectSegment={onSelectSegment}
            />
          )}

          <ConfidenceFreshnessPanel quality={replayPlan.quality} />
        </div>
      )}
    </div>
  );
};
