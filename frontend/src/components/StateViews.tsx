import React from 'react';
import { AlertOctagon, Compass, RefreshCw, RotateCcw } from 'lucide-react';

export const PlannerLoadingSkeleton: React.FC = () => (
  <div className="space-y-4 animate-pulse" aria-busy="true" aria-label="Loading trip analysis">
    <div className="h-24 rounded-2xl bg-slate-200" />
    <div className="h-[360px] rounded-2xl bg-slate-200" />
    <div className="h-[240px] rounded-2xl bg-slate-200" />
    <div className="grid gap-3 md:grid-cols-3">
      <div className="h-48 rounded-2xl bg-slate-200" />
      <div className="h-48 rounded-2xl bg-slate-200" />
      <div className="h-48 rounded-2xl bg-slate-200" />
    </div>
  </div>
);

interface EmptyRoutesStateProps {
  message: string;
  onReset: () => void;
}

export const EmptyRoutesState: React.FC<EmptyRoutesStateProps> = ({ message, onReset }) => (
  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center shadow-sm">
    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
      <Compass className="h-6 w-6" />
    </div>
    <h3 className="mt-4 text-base font-bold text-slate-900">No Route Alternatives Available</h3>
    <p className="mt-1.5 max-w-md text-sm text-slate-600">{message}</p>
    <button
      type="button"
      onClick={onReset}
      className="mt-5 inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-teal-800"
    >
      <RotateCcw className="h-3.5 w-3.5" />
      Restore Default Delhi–Agra Corridor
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
    className="rounded-2xl border-2 border-rose-200 bg-white p-6 shadow-sm"
  >
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
        <AlertOctagon className="h-6 w-6" />
      </div>
      <div className="flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-base font-bold text-slate-900">Unable to Complete Fog Analysis</h3>
          {errorCode && (
            <span className="rounded bg-rose-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-rose-800">
              {errorCode}
            </span>
          )}
        </div>
        <p className="mt-1.5 text-sm text-slate-700">{errorMessage}</p>
        <p className="mt-1 text-xs text-slate-500">
          FogWindow does not silently substitute stale weather values for current conditions.
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry Request
          </button>
          <button
            type="button"
            onClick={onSwitchToMock}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            {isLiveMode ? 'Switch to Mock Contract Mode' : 'Reset to Normal Mock State'}
          </button>
        </div>
      </div>
    </div>
  </div>
);
