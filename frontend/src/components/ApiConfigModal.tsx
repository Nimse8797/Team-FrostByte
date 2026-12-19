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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#161D1C]/45 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="API & QA State Settings"
    >
      <div className="animate-zoom-in w-full max-w-lg rounded-xl border border-[#C3C7C5] bg-white p-5">
        <div className="flex items-center justify-between border-b border-[#DFE3E1] pb-3">
          <div className="flex items-center gap-2">
            <Server className="h-5 w-5 text-[#293230]" />
            <h2 className="font-display text-base font-semibold text-[#161D1C]">
              Backend contract &amp; QA switcher
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[#737876] hover:bg-[#E9ECEB] hover:text-[#161D1C]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-sm">
          <div>
            <span className="block text-xs font-medium text-[#56615F]">API integration mode</span>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDraftMode('mock')}
                className={`rounded-xl border p-3 text-left transition ${
                  draftMode === 'mock'
                    ? 'border-[#293230] bg-[#F6F8F7] ring-1 ring-[#293230]'
                    : 'border-[#DFE3E1] hover:bg-[#F6F8F7]'
                }`}
              >
                <div className="font-medium text-[#161D1C]">Mock Contract</div>
                <div className="mt-0.5 text-xs text-[#56615F]">
                  Uses deterministic local contract &amp; time-aware generator
                </div>
              </button>
              <button
                type="button"
                onClick={() => setDraftMode('live')}
                className={`rounded-xl border p-3 text-left transition ${
                  draftMode === 'live'
                    ? 'border-[#293230] bg-[#F6F8F7] ring-1 ring-[#293230]'
                    : 'border-[#DFE3E1] hover:bg-[#F6F8F7]'
                }`}
              >
                <div className="font-medium text-[#161D1C]">Live AWS API</div>
                <div className="mt-0.5 text-xs text-[#56615F]">
                  Calls API Gateway /health, /plan, /replay endpoints
                </div>
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="api-base-url" className="block text-xs font-medium text-[#434846]">
              API Gateway base URL (public endpoint only — no secrets)
            </label>
            <div className="mt-1.5 flex gap-2">
              <input
                id="api-base-url"
                type="url"
                placeholder="https://xyz123.execute-api.ap-south-1.amazonaws.com/Prod"
                value={draftUrl}
                onChange={(e) => setDraftUrl(e.target.value)}
                className="flex-1 rounded-lg border border-[#C3C7C5] px-3 py-2 font-mono text-xs text-[#161D1C] outline-none focus:border-[#293230]"
              />
              <button
                type="button"
                onClick={handleCheck}
                disabled={checkingHealth}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#C3C7C5] bg-[#F6F8F7] px-3 py-2 text-xs font-medium text-[#161D1C] hover:bg-[#E9ECEB] disabled:opacity-50"
              >
                <Activity className="h-3.5 w-3.5" />
                {checkingHealth ? 'Checking…' : 'GET /health'}
              </button>
            </div>
            {health && (
              <div className="mt-2 flex items-center gap-2 rounded-lg bg-[#F6F8F7] px-3 py-1.5 text-xs text-[#434846]">
                <CheckCircle2
                  className={`h-3.5 w-3.5 ${
                    health.status === 'ok' ? 'text-[#1E4D3B]' : 'text-[#854D0E]'
                  }`}
                />
                <span>
                  Status: <strong className="uppercase">{health.status}</strong> · {health.service}{' '}
                  ({health.version})
                </span>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-[#DFE3E1] bg-[#F6F8F7] p-3">
            <span className="block text-xs font-medium text-[#434846]">
              UI edge-case simulator (Mock mode QA)
            </span>
            <p className="mt-0.5 text-[11px] text-[#56615F]">
              Verify loading, empty, partial-data (Unknown + proxy), and error states.
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'normal', label: 'Normal' },
                  { id: 'loading', label: 'Loading (1.2s)' },
                  { id: 'partial', label: 'Partial data' },
                  { id: 'empty', label: 'Empty routes' },
                  { id: 'error', label: 'API timeout error' },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setDraftSim(st.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                    draftSim === st.id
                      ? 'bg-[#293230] text-white'
                      : 'bg-white text-[#434846] ring-1 ring-[#C3C7C5] hover:bg-[#E9ECEB]'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2 border-t border-[#DFE3E1] pt-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#C3C7C5] px-4 py-2 text-xs font-medium text-[#434846] hover:bg-[#F6F8F7]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onApplyConfig(draftMode, draftUrl.trim(), draftSim);
              onClose();
            }}
            className="rounded-lg bg-[#293230] px-4 py-2 text-xs font-medium text-white hover:bg-[#3F4946]"
          >
            Apply &amp; run check
          </button>
        </div>
      </div>
    </div>
  );
};
