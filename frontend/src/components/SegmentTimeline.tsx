import React from 'react';
import { AlertTriangle, Clock, Database, MapPin, ZoomIn } from 'lucide-react';
import type { RouteOption } from '../types/fogwindow';
import { FOG_BANDS, formatIstTime, formatVisibility } from '../utils/fogClassifier';

interface SegmentTimelineProps {
  route: RouteOption;
  selectedSegmentId: string | null;
  onSelectSegment: (segmentId: string) => void;
}

export const SegmentTimeline: React.FC<SegmentTimelineProps> = ({
  route,
  selectedSegmentId,
  onSelectSegment,
}) => {
  return (
    <div className="animate-zoom-in rounded-xl border border-[#C3C7C5] bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DFE3E1] px-5 py-3.5">
        <div>
          <h2 className="font-display text-base font-semibold text-[#161D1C]">
            Segment breakdown — {route.routeName}
          </h2>
          <p className="text-xs text-[#56615F]">
            Evaluated at estimated arrival time · Click any stretch to zoom on map
          </p>
        </div>
        <span className="rounded-full border border-[#C3C7C5] bg-[#F6F8F7] px-2.5 py-0.5 font-mono text-xs text-[#434846]">
          {route.segments.length} segments
        </span>
      </div>

      <div className="max-h-[320px] divide-y divide-[#E9ECEB] overflow-y-auto">
        {route.segments.map((seg, idx) => {
          const band = FOG_BANDS[seg.level];
          const isSelected = seg.segmentId === selectedSegmentId;
          const isPeak = idx === route.peakSegmentIndex && seg.level !== 'clear';

          return (
            <button
              key={seg.segmentId}
              type="button"
              onClick={() => onSelectSegment(seg.segmentId)}
              className={`group flex w-full flex-col gap-2 px-5 py-3.5 text-left transition duration-100 sm:flex-row sm:items-center sm:justify-between ${
                isSelected ? 'bg-[#D9E5E2]/45' : 'hover:bg-[#F6F8F7]'
              }`}
            >
              <div className="flex items-start gap-3">
                <span
                  className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-medium text-white"
                  style={{ backgroundColor: band.color }}
                >
                  {idx + 1}
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-[#161D1C]">{seg.segmentName}</span>
                    {isPeak && (
                      <span className="rounded-full bg-[#FFDAD7] px-2 py-0.5 text-[11px] font-medium text-[#8A1B1E]">
                        Peak segment
                      </span>
                    )}
                    {seg.fallbackSignal?.used && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#F7E7CE] px-2 py-0.5 text-[11px] font-medium text-[#3B2004]">
                        <AlertTriangle className="h-3 w-3" />
                        Proxy signal
                      </span>
                    )}
                  </div>

                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#56615F]">
                    <span className="inline-flex items-center gap-1 font-mono text-[#293230]">
                      <Clock className="h-3 w-3 text-[#737876]" />
                      {formatIstTime(seg.estimatedArrival)}
                    </span>
                    <span>
                      {seg.distanceKm} km · {seg.travelMin} min
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                      <MapPin className="h-3 w-3 text-[#737876]" />
                      {seg.samplePoint[0].toFixed(2)}, {seg.samplePoint[1].toFixed(2)}
                    </span>
                  </div>

                  {seg.fallbackSignal?.used && (
                    <p className="mt-1 text-xs text-[#854D0E]">
                      RH {seg.fallbackSignal.humidityPct}% · T {seg.fallbackSignal.tempC}°C / Td{' '}
                      {seg.fallbackSignal.dewPointC}°C · Wind {seg.fallbackSignal.windMs} m/s (not
                      measured visibility)
                    </p>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center justify-between gap-3 pl-9 sm:justify-end sm:pl-0">
                <div className="text-left sm:text-right">
                  <div className="font-mono text-sm font-bold text-[#161D1C]">
                    {seg.visibilityM !== null
                      ? formatVisibility(seg.visibilityM)
                      : seg.fallbackSignal?.used
                      ? 'Proxy risk'
                      : 'Unavailable'}
                  </div>
                  <div className="flex items-center gap-1 text-[11px] text-[#737876] sm:justify-end">
                    <Database className="h-3 w-3" />
                    <span>
                      {seg.dataSource}
                      {seg.dataAgeMin !== null ? ` · ${seg.dataAgeMin}m old` : ''}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex flex-col items-end">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${band.badgeClass}`}
                    >
                      {band.shortLabel}
                    </span>
                    <span className="mt-0.5 font-mono text-[10px] text-[#737876]">
                      wt {band.weightLabel}
                    </span>
                  </div>
                  <ZoomIn className="h-4 w-4 text-[#737876] opacity-0 transition group-hover:text-[#293230] group-hover:opacity-100" />
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
