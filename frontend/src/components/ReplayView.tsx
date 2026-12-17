import React from 'react';
import { History, PlayCircle } from 'lucide-react';
import type { PlanResponse } from '../types/fogwindow';
import { REPLAY_PRESETS } from '../mocks/corridorData';
import { RecommendationBanner } from './RecommendationBanner';
import { RouteMap } from './RouteMap';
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
    <div className="space-y-5">
      {/* Replay Selector Header */}
      <div className="rounded-2xl border border-indigo-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
              <History className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900">
                Historical Fog Morning Replay (<code className="font-mono text-xs">POST /replay</code>)
              </h1>
              <p className="text-xs text-slate-500">
                Deterministic saved winter-fog datasets for reproducible walkthroughs &amp; demos
              </p>
            </div>
          </div>
          <span className="rounded-full bg-indigo-700 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white">
            Historical Replay / Demo Data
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
                className={`flex flex-col justify-between rounded-xl border p-3.5 text-left transition ${
                  isSelected
                    ? 'border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-600/20'
                    : 'border-slate-200 bg-slate-50/60 hover:bg-slate-50'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-semibold text-indigo-700">
                      {meta.dateLabel}
                    </span>
                    <PlayCircle
                      className={`h-4 w-4 ${isSelected ? 'text-indigo-700' : 'text-slate-400'}`}
                    />
                  </div>
                  <h2 className="mt-1 text-sm font-bold text-slate-900">{meta.title}</h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {meta.description}
                  </p>
                </div>
                <div className="mt-3 rounded-lg bg-white/90 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 ring-1 ring-slate-200/80">
                  <strong>Expected:</strong> {meta.expectedOutcome}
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
        <div className="h-64 animate-pulse rounded-2xl bg-slate-200" />
      ) : (
        <div className="space-y-5">
          <RecommendationBanner
            plan={replayPlan}
            onSelectRecommended={(dep, rId) => {
              onSelectDeparture(dep);
              onSelectRoute(rId);
            }}
          />

          <div className="grid gap-5 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <RouteMap
                routes={activeRoutes}
                selectedRouteId={activeRoute?.routeId ?? 'r1'}
                selectedDeparture={activeDepResult?.departure ?? ''}
                selectedSegmentId={selectedSegmentId}
                onSelectRoute={onSelectRoute}
                onSelectSegment={onSelectSegment}
              />
            </div>
            <div className="lg:col-span-5">
              <DepartureChart
                results={replayPlan.results}
                selectedDeparture={activeDepResult?.departure ?? ''}
                maxExposureThresholdMin={activePreset.defaultThresholdMin}
                recommendedDeparture={replayPlan.recommendation.departure}
                onSelectDeparture={onSelectDeparture}
              />
            </div>
          </div>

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
