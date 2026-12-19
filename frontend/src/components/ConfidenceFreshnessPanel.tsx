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
      ? 'bg-[#DCEEE5] text-[#0E291F] border-[#B8D7C8]'
      : quality.confidence === 'medium'
      ? 'bg-[#F7E7CE] text-[#3B2004] border-[#E6CEA8]'
      : 'bg-[#FFDAD7] text-[#410004] border-[#F2B8B5]';

  return (
    <div className="animate-zoom-in rounded-xl border border-[#C3C7C5] bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[#293230]" />
          <h2 className="font-display text-base font-semibold text-[#161D1C]">
            Data freshness &amp; confidence
          </h2>
        </div>
        <span
          className={`rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${confidenceStyle}`}
        >
          {quality.confidence} confidence
        </span>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-lg border border-[#DFE3E1] bg-[#F6F8F7] p-3">
          <span className="block text-xs text-[#56615F]">Weather coverage</span>
          <span className="mt-0.5 block font-mono text-base font-bold text-[#161D1C]">
            {quality.weatherCoveragePct}%
          </span>
          <span className="text-[11px] text-[#737876]">
            {quality.totalSegmentsCount - quality.missingSegmentsCount}/{quality.totalSegmentsCount}{' '}
            samples usable
          </span>
        </div>

        <div className="rounded-lg border border-[#DFE3E1] bg-[#F6F8F7] p-3">
          <span className="block text-xs text-[#56615F]">Data timestamp</span>
          <span className="mt-0.5 flex items-center gap-1 font-mono text-xs font-bold text-[#161D1C]">
            <Database className="h-3.5 w-3.5 text-[#56615F]" />
            {formatIstDateTime(quality.dataAsOf)}
          </span>
          <span className="text-[11px] text-[#737876]">Open-Meteo + route sampling</span>
        </div>

        <div className="rounded-lg border border-[#DFE3E1] bg-[#F6F8F7] p-3">
          <span className="block text-xs text-[#56615F]">Forecast lead time</span>
          <span className="mt-0.5 flex items-center gap-1 font-mono text-base font-bold text-[#161D1C]">
            <Clock className="h-3.5 w-3.5 text-[#56615F]" />
            +{quality.forecastLeadHours}h
          </span>
          <span className="text-[11px] text-[#737876]">Hourly grid interpolation</span>
        </div>

        <div className="rounded-lg border border-[#DFE3E1] bg-[#F6F8F7] p-3">
          <span className="block text-xs text-[#56615F]">Missing segments</span>
          <span
            className={`mt-0.5 block font-mono text-base font-bold ${
              quality.missingSegmentsCount > 0 ? 'text-[#8A1B1E]' : 'text-[#1E4D3B]'
            }`}
          >
            {quality.missingSegmentsCount}
          </span>
          <span className="text-[11px] text-[#737876]">Never imputed as clear</span>
        </div>
      </div>

      <div className="mt-4 flex items-start gap-2 rounded-lg bg-[#F6F8F7] px-3.5 py-2.5 text-xs leading-relaxed text-[#434846]">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#56615F]" />
        <p>
          FogWindow uses a deterministic visibility-band heuristic (not an official road-safety
          standard). Lower predicted fog exposure does not guarantee a safe journey; forecasts can
          miss localized highway fog patches and conditions may change rapidly.
        </p>
      </div>
    </div>
  );
};
