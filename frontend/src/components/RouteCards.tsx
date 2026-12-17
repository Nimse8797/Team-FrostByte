import React from 'react';
import { AlertCircle, Clock, Gauge, Route as RouteIcon, ShieldAlert } from 'lucide-react';
import type { RouteOption } from '../types/fogwindow';
import { FOG_BANDS, formatDuration, formatIstTime } from '../utils/fogClassifier';

interface RouteCardsProps {
  routes: RouteOption[];
  selectedDeparture: string;
  selectedRouteId: string;
  recommendedRouteId: string | null;
  recommendedDeparture: string | null;
  alphaSlowdown: number;
  maxExposureThresholdMin: number;
  onSelectRoute: (routeId: string) => void;
}

export const RouteCards: React.FC<RouteCardsProps> = ({
  routes,
  selectedDeparture,
  selectedRouteId,
  recommendedRouteId,
  recommendedDeparture,
  alphaSlowdown,
  maxExposureThresholdMin,
  onSelectRoute,
}) => {
  if (!routes.length) return null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            Route Alternatives for{' '}
            <span className="font-mono text-teal-700">{formatIstTime(selectedDeparture)}</span>
          </h3>
          <p className="text-xs text-slate-500">
            Ranked by predicted fog exposure first, then duration and confidence
          </p>
        </div>
        <span className="text-[11px] text-slate-500">
          Score: Fog Avoidance Score (0–100, higher is better)
        </span>
      </div>

      <div
        className={`grid gap-3 ${routes.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-3'}`}
      >
        {routes.map((route, idx) => {
          const isSelected = route.routeId === selectedRouteId;
          const isRecommended =
            route.routeId === recommendedRouteId && selectedDeparture === recommendedDeparture;
          const peakBand = FOG_BANDS[route.peakSegmentLevel];
          const exceedsThreshold = route.fogMinutes > maxExposureThresholdMin;

          return (
            <button
              key={route.routeId}
              type="button"
              onClick={() => onSelectRoute(route.routeId)}
              className={`group flex flex-col justify-between rounded-2xl border p-4 text-left transition-all ${
                isSelected
                  ? 'border-teal-600 bg-teal-50/40 ring-2 ring-teal-600/20 shadow-sm'
                  : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-sm'
              }`}
            >
              <div>
                {/* Card Header */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-slate-900 font-mono text-xs font-bold text-white">
                      #{idx + 1}
                    </span>
                    <span className="text-sm font-bold text-slate-900">{route.routeName}</span>
                  </div>
                  {isRecommended && (
                    <span className="shrink-0 rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-teal-800">
                      Lower Fog
                    </span>
                  )}
                </div>

                <p className="mt-1 line-clamp-2 text-xs text-slate-500">{route.roadSummary}</p>

                {/* Primary KPI Row */}
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <div
                    className={`rounded-xl border p-2.5 ${
                      exceedsThreshold
                        ? 'border-rose-200 bg-rose-50/70'
                        : 'border-slate-200 bg-slate-50/80'
                    }`}
                  >
                    <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Fog Exposure
                    </span>
                    <span
                      className={`mt-0.5 block font-mono text-lg font-bold ${
                        exceedsThreshold ? 'text-rose-700' : 'text-slate-900'
                      }`}
                    >
                      {route.fogMinutes} min
                    </span>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-2.5">
                    <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Avoidance Score
                    </span>
                    <div className="mt-0.5 flex items-baseline gap-1">
                      <span className="font-mono text-lg font-bold text-teal-700">
                        {route.fogAvoidanceScore}
                      </span>
                      <span className="text-xs text-slate-400">/ 100</span>
                    </div>
                  </div>
                </div>

                {/* Duration & Distance */}
                <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-2.5 text-xs">
                  <div className="flex items-center justify-between text-slate-600">
                    <span className="flex items-center gap-1.5">
                      <RouteIcon className="h-3.5 w-3.5 text-slate-400" />
                      Distance · Baseline
                    </span>
                    <span className="font-mono font-semibold text-slate-800">
                      {route.distanceKm} km · {formatDuration(route.durationMin)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-slate-600">
                    <span className="flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-amber-500" />
                      Fog-adjusted est.
                    </span>
                    <span className="font-mono font-semibold text-slate-900">
                      ~{formatDuration(route.fogAdjustedMin)}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-400">
                    Assumed estimate (α={alphaSlowdown.toFixed(1)}), not a guaranteed ETA.
                  </p>
                </div>
              </div>

              {/* Peak-Segment Guardrail (Section 3) */}
              <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    <ShieldAlert className="h-3 w-3 text-slate-500" />
                    Peak Segment Guardrail
                  </span>
                  <span
                    className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${peakBand.badgeClass}`}
                  >
                    {peakBand.shortLabel}
                  </span>
                </div>
                <p className="mt-1 truncate text-[11px] font-medium text-slate-700">
                  {route.peakSegmentName}
                </p>
                <div className="mt-1 flex items-center justify-between text-[10px] text-slate-500">
                  <span className="flex items-center gap-1">
                    <Gauge className="h-3 w-3" />
                    Composite (70/30): {route.compositeExposureScore}/100
                  </span>
                  {route.minorRoadPenaltyMin ? (
                    <span className="flex items-center gap-0.5 text-amber-700">
                      <AlertCircle className="h-3 w-3" />+{route.minorRoadPenaltyMin}m road penalty
                    </span>
                  ) : null}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
