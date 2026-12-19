import React from 'react';
import { AlertTriangle, ChevronRight, Clock, Database, MapPin, Search } from 'lucide-react';
import type { RouteOption } from '../types/fogwindow';
import { FOG_BANDS, formatIstTime, formatVisibility } from '../utils/fogClassifier';

interface SegmentInspectorProps {
  route: RouteOption | null;
  selectedSegmentId: string | null;
  open: boolean;
  onToggleOpen: () => void;
  onSelectAndZoomSegment: (segmentId: string) => void;
}

export const SegmentInspector: React.FC<SegmentInspectorProps> = ({
  route,
  selectedSegmentId,
  open,
  onToggleOpen,
  onSelectAndZoomSegment,
}) => {
  if (!open) return null;

  const activeSegment =
    route?.segments.find((s) => s.segmentId === selectedSegmentId) ??
    route?.segments[route.peakSegmentIndex] ??
    route?.segments[0] ??
    null;

  const activeBand = activeSegment ? FOG_BANDS[activeSegment.level] : FOG_BANDS.unknown;

  return (
    <aside className="alpine-inspector hidden w-[304px] shrink-0 border-l border-[#C3C7C5]/80 xl:block">
      <div className="sticky top-0 flex h-screen flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#C3C7C5]/80 px-4 py-3.5">
          <div>
            <h2 className="font-display text-sm font-semibold text-[#161D1C]">Segment Inspector</h2>
            <p className="text-xs text-[#56615F]">Click a stretch to zoom on map</p>
          </div>
          <button
            type="button"
            onClick={onToggleOpen}
            title="Hide Segment Inspector"
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#C3C7C5] bg-white text-[#434846] transition hover:bg-[#E9ECEB] hover:text-[#161D1C]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-4">
          {!route || !activeSegment ? (
            <div className="rounded-xl border border-[#DFE3E1] bg-white p-4 text-xs text-[#56615F]">
              Select a departure window and route to inspect road segments.
            </div>
          ) : (
            <>
              {/* Active Segment Detail Card */}
              <div className="animate-zoom-in rounded-xl border border-[#C3C7C5] bg-white p-4">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display text-sm font-semibold leading-snug text-[#161D1C]">
                    {activeSegment.segmentName}
                  </h3>
                  <span
                    className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${activeBand.badgeClass}`}
                  >
                    {activeBand.shortLabel}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <div className="rounded-lg bg-[#F6F8F7] p-2.5">
                    <span className="block text-[11px] text-[#56615F]">Visibility</span>
                    <span className="mt-0.5 block font-mono text-sm font-bold text-[#161D1C]">
                      {activeSegment.visibilityM !== null
                        ? formatVisibility(activeSegment.visibilityM)
                        : activeSegment.fallbackSignal?.used
                        ? 'Proxy'
                        : 'Unavailable'}
                    </span>
                  </div>

                  <div className="rounded-lg bg-[#F6F8F7] p-2.5">
                    <span className="block text-[11px] text-[#56615F]">Est. arrival</span>
                    <span className="mt-0.5 flex items-center gap-1 font-mono text-xs font-bold text-[#161D1C]">
                      <Clock className="h-3 w-3 text-[#56615F]" />
                      {formatIstTime(activeSegment.estimatedArrival)}
                    </span>
                  </div>
                </div>

                {activeSegment.fallbackSignal?.used ? (
                  <div className="mt-3 flex items-start gap-1.5 rounded-lg bg-[#F7E7CE] p-2.5 text-xs text-[#3B2004]">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>
                      Proxy used (RH {activeSegment.fallbackSignal.humidityPct}%, wind{' '}
                      {activeSegment.fallbackSignal.windMs} m/s) — not measured visibility.
                    </span>
                  </div>
                ) : (
                  <p className="mt-3 text-xs leading-relaxed text-[#434846]">
                    {activeSegment.distanceKm} km stretch (~{activeSegment.travelMin} min drive).
                    Fog weight <span className="font-mono">{activeBand.weightLabel}</span>.
                  </p>
                )}

                <div className="mt-2.5 flex items-center justify-between text-[11px] text-[#737876]">
                  <span className="inline-flex items-center gap-1">
                    <Database className="h-3 w-3" />
                    {activeSegment.dataSource}
                  </span>
                  <span className="font-mono">
                    {activeSegment.dataAgeMin !== null
                      ? `${activeSegment.dataAgeMin}m old`
                      : 'No age'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectAndZoomSegment(activeSegment.segmentId)}
                  className="mt-3.5 flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#293230] px-3 py-2 text-xs font-medium text-white transition hover:bg-[#3F4946]"
                >
                  <Search className="h-3.5 w-3.5" />
                  Zoom to segment
                </button>
              </div>

              {/* Segment List */}
              <div>
                <div className="mb-2 flex items-center justify-between px-1">
                  <span className="text-xs font-medium text-[#56615F]">Segments on route</span>
                  <span className="font-mono text-xs text-[#737876]">
                    {route.segments.length}
                  </span>
                </div>

                <div className="space-y-1.5">
                  {route.segments.map((seg, idx) => {
                    const band = FOG_BANDS[seg.level];
                    const isSelected = seg.segmentId === activeSegment.segmentId;
                    const isPeak = idx === route.peakSegmentIndex && seg.level !== 'clear';

                    return (
                      <button
                        key={seg.segmentId}
                        type="button"
                        onClick={() => onSelectAndZoomSegment(seg.segmentId)}
                        className={`w-full rounded-xl border bg-white px-3 py-2.5 text-left transition duration-100 ${
                          isSelected
                            ? 'border-[#293230] ring-1 ring-[#293230]'
                            : 'border-[#DFE3E1] hover:border-[#C3C7C5]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="line-clamp-1 text-xs font-medium text-[#161D1C]">
                            {idx + 1}. {seg.segmentName}
                          </span>
                          <span
                            className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium ${band.badgeClass}`}
                          >
                            {band.shortLabel}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center justify-between text-[11px] text-[#56615F]">
                          <span className="font-mono">
                            {seg.visibilityM !== null
                              ? formatVisibility(seg.visibilityM)
                              : seg.fallbackSignal?.used
                              ? 'Proxy'
                              : 'Unknown'}{' '}
                            · {formatIstTime(seg.estimatedArrival).replace(' IST', '')}
                          </span>
                          {isPeak && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-[#8A1B1E]">
                              <MapPin className="h-2.5 w-2.5" />
                              Peak
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </aside>
  );
};
