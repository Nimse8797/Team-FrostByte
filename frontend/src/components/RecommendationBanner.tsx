import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Info,
  MessageCircle,
  ShieldAlert,
} from 'lucide-react';
import type { PlanResponse } from '../types/fogwindow';
import { formatIstTime } from '../utils/fogClassifier';

interface RecommendationBannerProps {
  plan: PlanResponse;
  onSelectRecommended: (departure: string, routeId: string) => void;
  onOpenReplay?: () => void;
  onShareWhatsApp?: () => void;
}

export const RecommendationBanner: React.FC<RecommendationBannerProps> = ({
  plan,
  onSelectRecommended,
  onOpenReplay,
  onShareWhatsApp,
}) => {
  const isPostpone = plan.advice === 'postpone_or_reassess';
  const { recommendation, quality, isHistoricalReplay, replayMeta } = plan;

  return (
    <div className="space-y-3 animate-zoom-in">
      {isHistoricalReplay && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#C3C7C5] bg-[#E9ECEB] px-4 py-2.5 text-[#161D1C]"
        >
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center rounded-full bg-[#293230] px-2.5 py-0.5 text-[11px] font-medium text-white">
              Historical replay · Demo data
            </span>
            <p className="text-xs text-[#434846]">
              <strong className="font-medium text-[#161D1C]">
                {replayMeta?.title ?? 'Saved winter fog morning scenario'}
              </strong>{' '}
              — not live conditions.
            </p>
          </div>
          {replayMeta?.dateLabel && (
            <span className="font-mono text-xs text-[#56615F]">{replayMeta.dateLabel}</span>
          )}
        </div>
      )}

      {isPostpone ? (
        <div
          role="alert"
          className="rounded-xl border border-[#68000C] bg-[#8A1B1E] p-6 text-white"
        >
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFDAD7] px-2.5 py-0.5 text-xs font-medium text-[#410004]">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Postpone recommended
                </span>
                <span className="text-xs text-[#FFEDEB]/85">
                  Confidence: <span className="capitalize">{quality.confidence}</span> · Coverage{' '}
                  {quality.weatherCoveragePct}%
                </span>
              </div>

              <h1 className="font-display text-2xl font-semibold tracking-tight text-white sm:text-[28px] sm:leading-tight">
                {recommendation.reason}
              </h1>
              <p className="max-w-2xl text-sm leading-relaxed text-[#FFEDEB]/90">
                {recommendation.explanation}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
              {!isHistoricalReplay && onOpenReplay && (
                <button
                  type="button"
                  onClick={onOpenReplay}
                  className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-xs font-semibold text-[#68000C] transition hover:bg-[#FFEDEB]"
                >
                  Compare historical replay
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
              {onShareWhatsApp && (
                <button
                  type="button"
                  onClick={onShareWhatsApp}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/30 bg-white/10 px-3.5 py-2.5 text-xs font-medium text-white transition hover:bg-white/20"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  WhatsApp
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-[#293230] bg-[#293230] p-6 text-white">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCEEE5] px-2.5 py-0.5 text-xs font-medium text-[#0E291F]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Lower predicted fog exposure
                </span>
                <span className="inline-flex items-center gap-1 text-xs text-[#DBE5E1]/85">
                  <Info className="h-3.5 w-3.5" />
                  Heuristic estimate · Conditions may change
                </span>
              </div>

              <h1 className="font-display text-2xl font-semibold tracking-tight text-white sm:text-[28px] sm:leading-tight">
                Leave at{' '}
                <span className="font-mono text-[#DCEEE5]">
                  {formatIstTime(recommendation.departure)}
                </span>{' '}
                via {recommendation.routeName ?? recommendation.routeId}
              </h1>
              <p className="max-w-2xl text-sm leading-relaxed text-[#DBE5E1]/90">
                {recommendation.explanation}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start lg:self-center">
              {recommendation.departure && recommendation.routeId && (
                <button
                  type="button"
                  onClick={() =>
                    onSelectRecommended(recommendation.departure!, recommendation.routeId!)
                  }
                  className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-xs font-semibold text-[#293230] transition hover:bg-[#EFF1EF]"
                >
                  Switch to {formatIstTime(recommendation.departure).replace(' IST', '')} IST
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
              {onShareWhatsApp && (
                <button
                  type="button"
                  onClick={onShareWhatsApp}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3.5 py-2.5 text-xs font-medium text-white transition hover:bg-white/20"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  WhatsApp
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {quality.warnings.length > 0 && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#E6CEA8] bg-[#F7E7CE] px-4 py-2.5 text-xs text-[#3B2004]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#854D0E]" />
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
