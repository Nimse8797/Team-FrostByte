import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  ShieldAlert,
  TrendingDown,
} from 'lucide-react';
import type { PlanResponse } from '../types/fogwindow';
import { formatIstTime } from '../utils/fogClassifier';

interface RecommendationBannerProps {
  plan: PlanResponse;
  onSelectRecommended: (departure: string, routeId: string) => void;
  onOpenReplay?: () => void;
}

export const RecommendationBanner: React.FC<RecommendationBannerProps> = ({
  plan,
  onSelectRecommended,
  onOpenReplay,
}) => {
  const isPostpone = plan.advice === 'postpone_or_reassess';
  const { recommendation, quality, isHistoricalReplay, replayMeta } = plan;

  return (
    <div className="space-y-3">
      {/* Unmistakable Historical Replay Banner (Section 4 & 8) */}
      {isHistoricalReplay && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-300 bg-indigo-50 px-4 py-2.5 text-indigo-950 shadow-sm"
        >
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center rounded-md bg-indigo-700 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
              Historical Replay / Demo Data
            </span>
            <p className="text-xs font-medium sm:text-sm">
              {replayMeta?.title ?? 'Saved winter fog morning scenario'} —{' '}
              <span className="font-normal text-indigo-800">
                Not live weather or live routing conditions.
              </span>
            </p>
          </div>
          {replayMeta?.dateLabel && (
            <span className="font-mono text-xs font-medium text-indigo-800">
              {replayMeta.dateLabel}
            </span>
          )}
        </div>
      )}

      {/* Primary Advice Banner: Postpone vs Proceed With Care */}
      {isPostpone ? (
        <div
          role="alert"
          className="rounded-2xl border-2 border-rose-300 bg-gradient-to-r from-rose-50 via-amber-50/70 to-white p-4 shadow-sm sm:p-5"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-600 text-white shadow-sm">
                <ShieldAlert className="h-6 w-6" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-rose-800">
                    Postpone or Reassess Later
                  </span>
                  <span className="text-xs font-medium text-slate-600">
                    Confidence: <strong className="uppercase">{quality.confidence}</strong> ·
                    Coverage {quality.weatherCoveragePct}%
                  </span>
                </div>
                <h2 className="mt-1.5 text-base font-bold text-slate-900 sm:text-lg">
                  {recommendation.reason}
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-slate-700">
                  {recommendation.explanation}
                </p>
              </div>
            </div>

            {!isHistoricalReplay && onOpenReplay && (
              <button
                type="button"
                onClick={onOpenReplay}
                className="shrink-0 self-start rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
              >
                Compare Historical Fog Replay
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-teal-200 bg-gradient-to-r from-teal-50/90 via-emerald-50/50 to-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white shadow-sm">
                <TrendingDown className="h-6 w-6" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-teal-100 px-2.5 py-0.5 text-xs font-semibold text-teal-800">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Lower Predicted Fog Exposure
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs text-slate-600">
                    <Info className="h-3.5 w-3.5 text-slate-400" />
                    Heuristic estimate · Conditions may change
                  </span>
                </div>
                <h2 className="mt-1.5 text-base font-bold text-slate-900 sm:text-lg">
                  Recommended window:{' '}
                  <span className="font-mono text-teal-800">
                    {formatIstTime(recommendation.departure)}
                  </span>{' '}
                  via {recommendation.routeName ?? recommendation.routeId}
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-slate-700">
                  {recommendation.explanation}
                </p>
              </div>
            </div>

            {recommendation.departure && recommendation.routeId && (
              <button
                type="button"
                onClick={() =>
                  onSelectRecommended(recommendation.departure!, recommendation.routeId!)
                }
                className="inline-flex shrink-0 items-center gap-2 self-start rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-800 lg:self-center"
              >
                <Clock className="h-4 w-4" />
                Focus Recommended Window
              </button>
            )}
          </div>
        </div>
      )}

      {/* Quality Warnings if partial data or fallback signals exist */}
      {quality.warnings.length > 0 && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div className="space-y-0.5">
            {quality.warnings.map((w, i) => (
              <p key={i}>{w}</p>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
