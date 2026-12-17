import React from 'react';
import { Clock, Database, Info, ShieldCheck } from 'lucide-react';
import type { DataQuality } from '../types/fogwindow';
import { formatIstDateTime } from '../utils/fogClassifier';

interface ConfidenceFreshnessPanelProps {
  quality: DataQuality;
}

export const ConfidenceFreshnessPanel: React.FC<ConfidenceFreshnessPanelProps> = ({ quality }) => {
  const confidenceStyle =
    quality.confidence === 'high'
      ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
      : quality.confidence === 'medium'
      ? 'bg-amber-100 text-amber-800 border-amber-200'
      : 'bg-rose-100 text-rose-800 border-rose-200';

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-teal-600" />
          <h3 className="text-sm font-bold text-slate-900">Data Freshness &amp; Confidence</h3>
        </div>
        <span
          className={`rounded-full border px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide ${confidenceStyle}`}
        >
          {quality.confidence} Confidence
        </span>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl bg-slate-50 p-3">
          <span className="block text-[11px] font-medium text-slate-500">Weather Coverage</span>
          <span className="mt-0.5 block font-mono text-base font-bold text-slate-900">
            {quality.weatherCoveragePct}%
          </span>
          <span className="text-[10px] text-slate-400">
            {quality.totalSegmentsCount - quality.missingSegmentsCount}/{quality.totalSegmentsCount}{' '}
            samples usable
          </span>
        </div>

        <div className="rounded-xl bg-slate-50 p-3">
          <span className="block text-[11px] font-medium text-slate-500">Data Timestamp</span>
          <span className="mt-0.5 flex items-center gap-1 font-mono text-xs font-semibold text-slate-800">
            <Database className="h-3.5 w-3.5 text-slate-400" />
            {formatIstDateTime(quality.dataAsOf)}
          </span>
          <span className="text-[10px] text-slate-400">Open-Meteo + Route Sampling</span>
        </div>

        <div className="rounded-xl bg-slate-50 p-3">
          <span className="block text-[11px] font-medium text-slate-500">Forecast Lead Time</span>
          <span className="mt-0.5 flex items-center gap-1 font-mono text-base font-bold text-slate-900">
            <Clock className="h-3.5 w-3.5 text-slate-400" />
            +{quality.forecastLeadHours}h
          </span>
          <span className="text-[10px] text-slate-400">Hourly grid interpolation</span>
        </div>

        <div className="rounded-xl bg-slate-50 p-3">
          <span className="block text-[11px] font-medium text-slate-500">Missing Segments</span>
          <span
            className={`mt-0.5 block font-mono text-base font-bold ${
              quality.missingSegmentsCount > 0 ? 'text-rose-700' : 'text-emerald-700'
            }`}
          >
            {quality.missingSegmentsCount}
          </span>
          <span className="text-[10px] text-slate-400">Never imputed as clear</span>
        </div>
      </div>

      {/* Mandatory Responsible-Use & Heuristic Disclaimer */}
      <div className="mt-3 flex items-start gap-2 rounded-xl bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-600">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
        <p>
          FogWindow uses a deterministic visibility-band heuristic (not an official road-safety
          standard). Lower predicted fog exposure does not guarantee a safe journey; forecasts can
          miss localized highway fog patches and conditions may change rapidly.
        </p>
      </div>
    </div>
  );
};
