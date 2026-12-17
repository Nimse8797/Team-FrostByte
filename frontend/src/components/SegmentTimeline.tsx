import React from 'react';
import { AlertTriangle, Clock, Database, MapPin } from 'lucide-react';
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
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 sm:px-5">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            Segment-by-Segment Forecast Breakdown — {route.routeName}
          </h3>
          <p className="text-xs text-slate-500">
            Each road segment is evaluated at its estimated arrival time, not search time
          </p>
        </div>
        <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-medium text-slate-600">
          {route.segments.length} sampled segments
        </span>
      </div>

      <div className="max-h-[340px] divide-y divide-slate-100 overflow-y-auto">
        {route.segments.map((seg, idx) => {
          const band = FOG_BANDS[seg.level];
          const isSelected = seg.segmentId === selectedSegmentId;
          const isPeak = idx === route.peakSegmentIndex && seg.level !== 'clear';

          return (
            <button
              key={seg.segmentId}
              type="button"
              onClick={() => onSelectSegment(seg.segmentId)}
              className={`flex w-full flex-col gap-2 px-4 py-3 text-left transition sm:flex-row sm:items-center sm:justify-between sm:px-5 ${
                isSelected ? 'bg-teal-50/70' : 'hover:bg-slate-50'
              }`}
            >
              {/* Left: index + segment name + tags */}
              <div className="flex items-start gap-3">
                <span
                  className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
                  style={{ backgroundColor: band.color }}
                >
                  {idx + 1}
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900">{seg.segmentName}</span>
                    {isPeak && (
                      <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-rose-800">
                        Peak Segment
                      </span>
                    )}
                    {seg.fallbackSignal?.used && (
                      <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
                        <AlertTriangle className="h-3 w-3" />
                        Proxy Signal
                      </span>
                    )}
                  </div>

                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1 font-mono text-slate-700">
                      <Clock className="h-3 w-3 text-slate-400" />
                      ETA {formatIstTime(seg.estimatedArrival)}
                    </span>
                    <span>
                      {seg.distanceKm} km · {seg.travelMin} min
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3 text-slate-400" />
                      {seg.samplePoint[0].toFixed(2)}, {seg.samplePoint[1].toFixed(2)}
                    </span>
                  </div>

                  {seg.fallbackSignal?.used && (
                    <p className="mt-1 text-[11px] text-amber-800">
                      RH {seg.fallbackSignal.humidityPct}% · T {seg.fallbackSignal.tempC}°C / Td{' '}
                      {seg.fallbackSignal.dewPointC}°C · Wind {seg.fallbackSignal.windMs} m/s (not
                      measured visibility)
                    </p>
                  )}
                </div>
              </div>

              {/* Right: visibility, fog level badge, data source */}
              <div className="flex shrink-0 items-center justify-between gap-4 pl-9 sm:justify-end sm:pl-0">
                <div className="text-left sm:text-right">
                  <div className="font-mono text-sm font-bold text-slate-900">
                    {seg.visibilityM !== null
                      ? formatVisibility(seg.visibilityM)
                      : seg.fallbackSignal?.used
                      ? 'Proxy Fog Risk'
                      : 'Unavailable'}
                  </div>
                  <div className="flex items-center gap-1 text-[11px] text-slate-400 sm:justify-end">
                    <Database className="h-3 w-3" />
                    <span>
                      {seg.dataSource}
                      {seg.dataAgeMin !== null ? ` · ${seg.dataAgeMin}m old` : ''}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col items-end">
                  <span
                    className={`rounded-lg border px-2 py-0.5 text-xs font-bold ${band.badgeClass}`}
                  >
                    {band.shortLabel}
                  </span>
                  <span className="mt-0.5 font-mono text-[10px] text-slate-400">
                    wt {band.weightLabel}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
