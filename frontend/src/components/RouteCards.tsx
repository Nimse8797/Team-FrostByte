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
    <div className="space-y-3 animate-zoom-in">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-semibold text-[#161D1C]">
            Route alternatives ·{' '}
            <span className="font-mono text-[#293230]">{formatIstTime(selectedDeparture)}</span>
          </h2>
          <p className="text-xs text-[#56615F]">
            Click a route card to highlight its segments on the map
          </p>
        </div>
        <span className="text-xs text-[#737876]">
          Fog Avoidance Score (0–100, higher is better)
        </span>
      </div>

      <div
        className={`grid gap-4 ${routes.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-3'}`}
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
              className={`group flex flex-col justify-between rounded-xl border bg-white p-5 text-left transition duration-100 ${
                isSelected
                  ? 'border-[#293230] ring-1 ring-[#293230]'
                  : 'border-[#C3C7C5] hover:border-[#737876]'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-md font-mono text-xs font-medium ${
                        isSelected
                          ? 'bg-[#293230] text-white'
                          : 'bg-[#E9ECEB] text-[#434846]'
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    <span className="font-display text-sm font-semibold text-[#161D1C]">
                      {route.routeName}
                    </span>
                  </div>
                  {isRecommended && (
                    <span className="shrink-0 rounded-full border border-[#B8D7C8] bg-[#DCEEE5] px-2.5 py-0.5 text-[11px] font-medium text-[#0E291F]">
                      Lower Fog
                    </span>
                  )}
                </div>

                <p className="mt-1.5 line-clamp-2 text-xs text-[#56615F]">{route.roadSummary}</p>

                {/* Primary Metrics */}
                <div className="mt-4 grid grid-cols-2 gap-2.5">
                  <div
                    className={`rounded-lg border p-3 ${
                      exceedsThreshold
                        ? 'border-[#F2B8B5] bg-[#FFDAD7]/45'
                        : 'border-[#DFE3E1] bg-[#F6F8F7]'
                    }`}
                  >
                    <span className="block text-[11px] text-[#56615F]">Predicted fog</span>
                    <span
                      className={`mt-0.5 block font-mono text-lg font-bold ${
                        exceedsThreshold ? 'text-[#8A1B1E]' : 'text-[#161D1C]'
                      }`}
                    >
                      {route.fogMinutes} min
                    </span>
                  </div>

                  <div className="rounded-lg border border-[#DFE3E1] bg-[#F6F8F7] p-3">
                    <span className="block text-[11px] text-[#56615F]">Avoidance score</span>
                    <div className="mt-0.5 flex items-baseline gap-1">
                      <span className="font-mono text-lg font-bold text-[#1E4D3B]">
                        {route.fogAvoidanceScore}
                      </span>
                      <span className="text-xs text-[#737876]">/ 100</span>
                    </div>
                  </div>
                </div>

                {/* Duration & Distance */}
                <div className="mt-4 space-y-1.5 border-t border-[#E9ECEB] pt-3 text-xs">
                  <div className="flex items-center justify-between text-[#56615F]">
                    <span className="flex items-center gap-1.5">
                      <RouteIcon className="h-3.5 w-3.5 text-[#737876]" />
                      Distance · Baseline
                    </span>
                    <span className="font-mono font-medium text-[#161D1C]">
                      {route.distanceKm} km · {formatDuration(route.durationMin)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[#56615F]">
                    <span className="flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-[#854D0E]" />
                      Fog-adjusted est.
                    </span>
                    <span className="font-mono font-medium text-[#161D1C]">
                      ~{formatDuration(route.fogAdjustedMin)}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#737876]">
                    Assumed estimate (α={alphaSlowdown.toFixed(1)}), not a guaranteed ETA.
                  </p>
                </div>
              </div>

              {/* Peak-Segment Guardrail */}
              <div className="mt-4 rounded-lg border border-[#DFE3E1] bg-[#F6F8F7] p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1 text-[11px] font-medium text-[#434846]">
                    <ShieldAlert className="h-3.5 w-3.5 text-[#56615F]" />
                    Peak segment guardrail
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${peakBand.badgeClass}`}
                  >
                    {peakBand.shortLabel}
                  </span>
                </div>
                <p className="mt-1 truncate text-xs font-medium text-[#161D1C]">
                  {route.peakSegmentName}
                </p>
                <div className="mt-1 flex items-center justify-between text-[11px] text-[#56615F]">
                  <span className="flex items-center gap-1">
                    <Gauge className="h-3 w-3" />
                    Composite (70/30): {route.compositeExposureScore}/100
                  </span>
                  {route.minorRoadPenaltyMin ? (
                    <span className="flex items-center gap-0.5 text-[#854D0E]">
                      <AlertCircle className="h-3 w-3" />+{route.minorRoadPenaltyMin}m assumed road penalty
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
