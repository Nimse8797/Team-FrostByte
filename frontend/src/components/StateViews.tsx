import React from 'react';
import { AlertOctagon, Compass, RefreshCw, RotateCcw } from 'lucide-react';

export const PlannerLoadingSkeleton: React.FC = () => (
  <div className="space-y-4 animate-pulse" aria-busy="true" aria-label="Loading trip analysis">
    <div className="h-28 rounded-xl bg-[#E2E6E4]" />
    <div className="h-[360px] rounded-xl bg-[#E2E6E4]" />
    <div className="h-[240px] rounded-xl bg-[#E2E6E4]" />
    <div className="grid gap-3 md:grid-cols-3">
      <div className="h-48 rounded-xl bg-[#E2E6E4]" />
      <div className="h-48 rounded-xl bg-[#E2E6E4]" />
      <div className="h-48 rounded-xl bg-[#E2E6E4]" />
    </div>
  </div>
);

interface EmptyRoutesStateProps {
  message: string;
  onReset: () => void;
}

export const EmptyRoutesState: React.FC<EmptyRoutesStateProps> = ({ message, onReset }) => (
  <div className="animate-zoom-in flex flex-col items-center justify-center rounded-xl border border-dashed border-[#C3C7C5] bg-white px-6 py-14 text-center">
    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#F6F8F7] text-[#293230]">
      <Compass className="h-6 w-6" />
    </div>
    <h3 className="font-display mt-4 text-base font-semibold text-[#161D1C]">
      No route alternatives available
    </h3>
    <p className="mt-1.5 max-w-md text-sm text-[#56615F]">{message}</p>
    <button
      type="button"
      onClick={onReset}
      className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#293230] px-4 py-2 text-xs font-medium text-white hover:bg-[#3F4946]"
    >
      <RotateCcw className="h-3.5 w-3.5" />
      Restore default Delhi–Agra corridor
    </button>
  </div>
);

interface ErrorStateBannerProps {
  errorMessage: string;
  errorCode?: string;
  onRetry: () => void;
  onSwitchToMock: () => void;
  isLiveMode: boolean;
}

export const ErrorStateBanner: React.FC<ErrorStateBannerProps> = ({
  errorMessage,
  errorCode,
  onRetry,
  onSwitchToMock,
  isLiveMode,
}) => (
  <div
    role="alert"
    className="animate-zoom-in rounded-xl border border-[#8A1B1E] bg-white p-6"
  >
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#FFDAD7] text-[#8A1B1E]">
        <AlertOctagon className="h-6 w-6" />
      </div>
      <div className="flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-display text-base font-semibold text-[#161D1C]">
            Unable to complete fog analysis
          </h3>
          {errorCode && (
            <span className="rounded-full bg-[#FFDAD7] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#410004]">
              {errorCode}
            </span>
          )}
        </div>
        <p className="mt-1.5 text-sm text-[#434846]">{errorMessage}</p>
        <p className="mt-1 text-xs text-[#737876]">
          FogWindow does not silently substitute stale weather values for current conditions.
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#293230] px-4 py-2 text-xs font-medium text-white hover:bg-[#3F4946]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry request
          </button>
          <button
            type="button"
            onClick={onSwitchToMock}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#C3C7C5] bg-[#F6F8F7] px-4 py-2 text-xs font-medium text-[#161D1C] hover:bg-[#E9ECEB]"
          >
            {isLiveMode ? 'Switch to Mock Contract mode' : 'Reset to normal mock state'}
          </button>
        </div>
      </div>
    </div>
  </div>
);
