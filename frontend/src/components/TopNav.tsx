import React from 'react';
import {
  Activity,
  BarChart3,
  CloudFog,
  Compass,
  History,
  Settings2,
  Share2,
  Check,
} from 'lucide-react';
import type { AppView, DataSourceMode, HealthResponse, SimulatedState } from '../types/fogwindow';

interface TopNavProps {
  activeView: AppView;
  onChangeView: (view: AppView) => void;
  dataMode: DataSourceMode;
  health: HealthResponse | null;
  simulatedState: SimulatedState;
  onOpenApiModal: () => void;
  onShareSummary: () => void;
  shareCopied: boolean;
}

export const TopNav: React.FC<TopNavProps> = ({
  activeView,
  onChangeView,
  dataMode,
  health,
  simulatedState,
  onOpenApiModal,
  onShareSummary,
  shareCopied,
}) => {
  const navItems: { id: AppView; label: string; icon: React.ReactNode; badge?: string }[] = [
    { id: 'planner', label: 'Trip Planner', icon: <Compass className="h-4 w-4" /> },
    {
      id: 'replay',
      label: 'Historical Replay',
      icon: <History className="h-4 w-4" />,
      badge: 'Demo',
    },
    { id: 'validation', label: 'Forecast Validation', icon: <BarChart3 className="h-4 w-4" /> },
  ];

  const isHealthy = health?.status === 'ok';

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-teal-600 to-slate-800 text-white shadow-sm">
            <CloudFog className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-bold tracking-tight text-slate-900">FogWindow</span>
              <span className="hidden rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-700 ring-1 ring-inset ring-teal-600/20 sm:inline-block">
                Winter SafeRoute
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Time-aware departure &amp; route fog advisor · Delhi–Agra
            </p>
          </div>
        </div>

        {/* Desktop Navigation */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-1 rounded-xl bg-slate-100 p-1 md:flex"
        >
          {navItems.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeView(item.id)}
                className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-all ${
                  active
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:bg-white/60 hover:text-slate-900'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
                {item.badge && (
                  <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onShareSummary}
            title="Copy shareable trip summary"
            className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 sm:inline-flex"
          >
            {shareCopied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                <span className="text-emerald-700">Copied</span>
              </>
            ) : (
              <>
                <Share2 className="h-3.5 w-3.5 text-slate-500" />
                <span>Share Summary</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenApiModal}
            className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50"
          >
            <span
              className={`h-2 w-2 rounded-full ${
                simulatedState !== 'normal'
                  ? 'bg-amber-500'
                  : dataMode === 'live'
                  ? isHealthy
                    ? 'bg-emerald-500'
                    : 'bg-red-500'
                  : 'bg-teal-500'
              }`}
            />
            <span className="hidden sm:inline">
              {dataMode === 'live' ? 'Live API' : 'Mock Contract'}
            </span>
            {simulatedState !== 'normal' && (
              <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-amber-800">
                QA: {simulatedState}
              </span>
            )}
            <Activity className="h-3.5 w-3.5 text-slate-400 sm:hidden" />
            <Settings2 className="h-3.5 w-3.5 text-slate-400" />
          </button>
        </div>
      </div>

      {/* Mobile Navigation */}
      <div className="flex border-t border-slate-100 bg-slate-50/70 px-2 py-1.5 md:hidden">
        {navItems.map((item) => {
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeView(item.id)}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition ${
                active ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </header>
  );
};
