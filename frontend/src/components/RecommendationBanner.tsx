import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Info,
  Loader2,
  MessageCircle,
  ShieldAlert,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import type { DataSourceMode, PlanResponse } from '../types/fogwindow';
import { fetchVoiceSummary } from '../services/api';
import { formatIstTime } from '../utils/fogClassifier';
import { base64ToAudioBlob, buildHindiTripSummary } from '../utils/voiceSummary';

interface RecommendationBannerProps {
  plan: PlanResponse;
  onSelectRecommended: (departure: string, routeId: string) => void;
  onOpenReplay?: () => void;
  onShareWhatsApp?: () => void;
  dataMode?: DataSourceMode;
  apiBaseUrl?: string;
  originLabel?: string;
  destinationLabel?: string;
}

export const RecommendationBanner: React.FC<RecommendationBannerProps> = ({
  plan,
  onSelectRecommended,
  onOpenReplay,
  onShareWhatsApp,
  dataMode = 'mock',
  apiBaseUrl = '',
  originLabel,
  destinationLabel,
}) => {
  const isPostpone = plan.advice === 'postpone_or_reassess';
  const { recommendation, quality, isHistoricalReplay, replayMeta } = plan;

  const [voiceLoading, setVoiceLoading] = useState(false);
  const [voicePlaying, setVoicePlaying] = useState(false);
  const [voiceText, setVoiceText] = useState<string | null>(null);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setVoicePlaying(false);
  };

  useEffect(() => {
    stopAudio();
    setVoiceText(null);
    setVoiceNotice(null);
    return () => {
      stopAudio();
    };
  }, [plan]);

  const handleToggleHindiVoice = async () => {
    if (voicePlaying) {
      stopAudio();
      return;
    }

    const summary = buildHindiTripSummary(plan, { originLabel, destinationLabel });
    setVoiceText(summary);
    setVoiceNotice(null);

    if (dataMode !== 'live' || !apiBaseUrl.trim()) {
      setVoiceNotice('Hindi text ready · Amazon Polly audio requires Live AWS API mode.');
      return;
    }

    setVoiceLoading(true);
    try {
      const res = await fetchVoiceSummary({
        text: summary,
        language: 'hi-IN',
        mode: dataMode,
        apiBaseUrl,
      });

      if (!res.audioBase64) {
        setVoiceNotice('Hindi text ready · Audio stream not available.');
        return;
      }

      stopAudio();
      const blob = base64ToAudioBlob(res.audioBase64, res.contentType || 'audio/mpeg');
      const url = URL.createObjectURL(blob);
      objectUrlRef.current = url;

      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended = () => stopAudio();
      audio.onerror = () => {
        stopAudio();
        setVoiceNotice('Audio playback blocked by browser · Hindi summary shown below.');
      };

      setVoicePlaying(true);
      setVoiceNotice(`Amazon Polly · ${res.voiceId} (${res.languageCode})`);
      await audio.play();
    } catch (err) {
      stopAudio();
      setVoiceNotice(
        err instanceof Error
          ? `Amazon Polly unavailable (${err.message}) · Hindi summary shown below.`
          : 'Amazon Polly unavailable · Hindi summary shown below.'
      );
    } finally {
      setVoiceLoading(false);
    }
  };

  const voiceButtonLabel = voiceLoading
    ? 'Loading audio…'
    : voicePlaying
    ? 'Stop Hindi'
    : 'सुनें (Hindi)';

  const renderVoiceButton = (isPostponeCard: boolean) => (
    <button
      type="button"
      onClick={() => void handleToggleHindiVoice()}
      disabled={voiceLoading}
      title="Play Hindi voice summary via Amazon Polly"
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-2.5 text-xs font-medium transition disabled:opacity-60 ${
        isPostponeCard
          ? 'border-white/30 bg-white/10 text-white hover:bg-white/20'
          : 'border-white/25 bg-white/10 text-white hover:bg-white/20'
      }`}
    >
      {voiceLoading ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : voicePlaying ? (
        <Square className="h-3.5 w-3.5 fill-current" />
      ) : (
        <Volume2 className="h-3.5 w-3.5" />
      )}
      <span>{voiceButtonLabel}</span>
    </button>
  );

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
              {!isHistoricalReplay && renderVoiceButton(true)}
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
              {!isHistoricalReplay && renderVoiceButton(false)}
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

      {voiceText && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-[#C3C7C5] bg-white px-4 py-3 text-xs text-[#161D1C]">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#DCEEE5] px-2 py-0.5 text-[11px] font-medium text-[#0E291F]">
                <Volume2 className="h-3 w-3" />
                Hindi Voice Summary
              </span>
              {voiceNotice && <span className="text-[11px] text-[#56615F]">{voiceNotice}</span>}
            </div>
            <p className="text-xs leading-relaxed text-[#293230]">{voiceText}</p>
          </div>
          <button
            type="button"
            aria-label="Close Hindi voice summary"
            onClick={() => {
              stopAudio();
              setVoiceText(null);
              setVoiceNotice(null);
            }}
            className="rounded p-1 text-[#737876] hover:bg-[#EFF1EF] hover:text-[#161D1C]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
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
