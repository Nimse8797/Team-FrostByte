import React, { useState } from 'react';
import { Activity, CheckCircle2, Server, X } from 'lucide-react';
import type { DataSourceMode, HealthResponse, SimulatedState } from '../types/fogwindow';

interface ApiConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  dataMode: DataSourceMode;
  apiBaseUrl: string;
  health: HealthResponse | null;
  simulatedState: SimulatedState;
  onApplyConfig: (mode: DataSourceMode, url: string, simState: SimulatedState) => void;
  onTestHealth: (mode: DataSourceMode, url: string) => Promise<void>;
}

export const ApiConfigModal: React.FC<ApiConfigModalProps> = ({
  isOpen,
  onClose,
  dataMode,
  apiBaseUrl,
  health,
  simulatedState,
  onApplyConfig,
  onTestHealth,
}) => {
  const [draftMode, setDraftMode] = useState<DataSourceMode>(dataMode);
  const [draftUrl, setDraftUrl] = useState(apiBaseUrl);
  const [draftSim, setDraftSim] = useState<SimulatedState>(simulatedState);
  const [checkingHealth, setCheckingHealth] = useState(false);

  if (!isOpen) return null;

  const handleCheck = async () => {
    setCheckingHealth(true);
    try {
      await onTestHealth(draftMode, draftUrl);
    } finally {
      setCheckingHealth(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="API & QA State Settings"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Server className="h-5 w-5 text-teal-600" />
            <h2 className="text-base font-bold text-slate-900">
              Backend Contract &amp; QA State Switcher
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-sm">
          {/* Data Source Mode */}
          <div>
            <span className="block text-xs font-bold uppercase tracking-wider text-slate-500">
              API Integration Mode
            </span>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDraftMode('mock')}
                className={`rounded-xl border p-3 text-left transition ${
                  draftMode === 'mock'
                    ? 'border-teal-600 bg-teal-50/70 ring-2 ring-teal-600/20'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="font-semibold text-slate-900">Mock Contract</div>
                <div className="mt-0.5 text-xs text-slate-500">
                  Uses deterministic local contract &amp; time-aware generator
                </div>
              </button>
              <button
                type="button"
                onClick={() => setDraftMode('live')}
                className={`rounded-xl border p-3 text-left transition ${
                  draftMode === 'live'
                    ? 'border-teal-600 bg-teal-50/70 ring-2 ring-teal-600/20'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="font-semibold text-slate-900">Live AWS API</div>
                <div className="mt-0.5 text-xs text-slate-500">
                  Calls API Gateway /health, /plan, /replay endpoints
                </div>
              </button>
            </div>
          </div>

          {/* API Gateway URL */}
          <div>
            <label
              htmlFor="api-base-url"
              className="block text-xs font-semibold text-slate-700"
            >
              API Gateway Base URL (Public endpoint only — no secrets)
            </label>
            <div className="mt-1 flex gap-2">
              <input
                id="api-base-url"
                type="url"
                placeholder="https://xyz123.execute-api.ap-south-1.amazonaws.com"
                value={draftUrl}
                onChange={(e) => setDraftUrl(e.target.value)}
                className="flex-1 rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs text-slate-800 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
              />
              <button
                type="button"
                onClick={handleCheck}
                disabled={checkingHealth}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                <Activity className="h-3.5 w-3.5" />
                {checkingHealth ? 'Checking…' : 'GET /health'}
              </button>
            </div>
            {health && (
              <div className="mt-2 flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-1.5 text-xs text-slate-700">
                <CheckCircle2
                  className={`h-3.5 w-3.5 ${
                    health.status === 'ok' ? 'text-emerald-600' : 'text-amber-600'
                  }`}
                />
                <span>
                  Status: <strong className="uppercase">{health.status}</strong> · {health.service}{' '}
                  ({health.version})
                </span>
              </div>
            )}
          </div>

          {/* Definition of Done QA State Simulator */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <span className="block text-xs font-bold uppercase tracking-wider text-slate-600">
              UI Edge-Case Simulator (Mock Mode QA)
            </span>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Verify loading, empty, partial-data (Unknown + proxy), and error states required by
              the Definition of Done.
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'normal', label: 'Normal' },
                  { id: 'loading', label: 'Loading (1.2s)' },
                  { id: 'partial', label: 'Partial Data' },
                  { id: 'empty', label: 'Empty Routes' },
                  { id: 'error', label: 'API Timeout Error' },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setDraftSim(st.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    draftSim === st.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onApplyConfig(draftMode, draftUrl.trim(), draftSim);
              onClose();
            }}
            className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
          >
            Apply &amp; Run Check
          </button>
        </div>
      </div>
    </div>
  );
};
