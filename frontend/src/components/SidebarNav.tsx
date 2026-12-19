import React from 'react';
import {
  BarChart3,
  Check,
  ChevronLeft,
  Compass,
  Copy,
  History,
  MessageCircle,
  Settings2,
  Trees,
  X,
} from 'lucide-react';
import type {
  AppView,
  DataSourceMode,
  DepartureResult,
  HealthResponse,
  PlanRequest,
  SimulatedState,
} from '../types/fogwindow';
import { FOG_BANDS, formatIstTime } from '../utils/fogClassifier';
import { TripForm } from './TripForm';

interface SidebarNavProps {
  activeView: AppView;
  onChangeView: (view: AppView) => void;
  collapsed: boolean;
  mobileOpen: boolean;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  request: PlanRequest;
  loadingPlan: boolean;
  activeScenarioPreset: 'optimal_later' | 'severe_postpone' | 'partial_coverage';
  onSubmitPlan: (
    nextRequest: PlanRequest,
    preset?: 'optimal_later' | 'severe_postpone' | 'partial_coverage'
  ) => void;
  onSelectScenarioPreset: (preset: 'optimal_later' | 'severe_postpone' | 'partial_coverage') => void;
  departureResults: DepartureResult[];
  selectedDeparture: string;
  recommendedDeparture: string | null;
  onSelectDeparture: (dep: string) => void;
  dataMode: DataSourceMode;
  health: HealthResponse | null;
  simulatedState: SimulatedState;
  onOpenApiModal: () => void;
  onShareSummary: () => void;
  onShareWhatsApp: () => void;
  shareCopied: boolean;
}

export const SidebarNav: React.FC<SidebarNavProps> = ({
  activeView,
  onChangeView,
  collapsed,
  mobileOpen,
  onToggleCollapse,
  onCloseMobile,
  request,
  loadingPlan,
  activeScenarioPreset,
  onSubmitPlan,
  onSelectScenarioPreset,
  departureResults,
  selectedDeparture,
  recommendedDeparture,
  onSelectDeparture,
  dataMode,
  health,
  simulatedState,
  onOpenApiModal,
  onShareSummary,
  onShareWhatsApp,
  shareCopied,
}) => {
  const navItems: { id: AppView; label: string; hint: string; icon: React.ReactNode; badge?: string }[] = [
    {
      id: 'planner',
      label: 'Trip Planner',
      hint: 'Compare times & routes',
      icon: <Compass className="h-4 w-4" />,
    },
    {
      id: 'replay',
      label: 'Historical Replay',
      hint: 'Saved foggy mornings',
      icon: <History className="h-4 w-4" />,
      badge: 'Demo',
    },
    {
      id: 'validation',
      label: 'Forecast Validation',
      hint: 'METAR accuracy check',
      icon: <BarChart3 className="h-4 w-4" />,
    },
  ];

  const isHealthy = health?.status === 'ok';

  const sidebarBody = (
    <div className="flex h-full flex-col bg-[#F6F8F7] text-[#161D1C]">
      {/* Brand Header */}
      <div className="flex items-center justify-between border-b border-[#C3C7C5]/80 px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#293230] text-white">
            <Trees className="h-4 w-4" />
          </div>
          {!collapsed && (
            <div>
              <span className="font-display block text-base font-semibold tracking-tight text-[#161D1C]">
                FogWindow
              </span>
              <p className="text-xs text-[#56615F]">Winter SafeRoute · North India</p>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={mobileOpen ? onCloseMobile : onToggleCollapse}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#C3C7C5] bg-white text-[#434846] transition hover:bg-[#E9ECEB] hover:text-[#161D1C]"
        >
          {mobileOpen ? (
            <X className="h-4 w-4" />
          ) : (
            <ChevronLeft className={`h-4 w-4 transition-transform ${collapsed ? 'rotate-180' : ''}`} />
          )}
        </button>
      </div>

      {/* Scrollable Navigation + Trip Controls */}
      <div className="flex-1 space-y-5 overflow-y-auto px-3.5 py-4">
        <nav aria-label="Sidebar navigation" className="space-y-1">
          {!collapsed && (
            <span className="px-2 text-xs font-medium text-[#737876]">Navigation</span>
          )}
          {navItems.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                title={item.label}
                onClick={() => {
                  onChangeView(item.id);
                  if (mobileOpen) onCloseMobile();
                }}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left transition duration-100 ${
                  active
                    ? 'bg-[#293230] text-white'
                    : 'text-[#434846] hover:bg-[#E9ECEB] hover:text-[#161D1C]'
                } ${collapsed ? 'justify-center px-2' : ''}`}
              >
                <span className="shrink-0">{item.icon}</span>
                {!collapsed && (
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="truncate text-sm font-medium">{item.label}</span>
                      {item.badge && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                            active
                              ? 'bg-[#3F4946] text-[#DBE5E1]'
                              : 'bg-[#F7E7CE] text-[#3B2004]'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </div>
                    <span
                      className={`block truncate text-xs ${
                        active ? 'text-[#DBE5E1]/80' : 'text-[#737876]'
                      }`}
                    >
                      {item.hint}
                    </span>
                  </div>
                )}
              </button>
            );
          })}
        </nav>

        {/* Quick Departure Window List */}
        {!collapsed && activeView === 'planner' && departureResults.length > 0 && (
          <div className="space-y-2 border-t border-[#DFE3E1] pt-4">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-medium text-[#56615F]">Departure windows</span>
              <span className="font-mono text-xs text-[#293230]">
                {formatIstTime(selectedDeparture)}
              </span>
            </div>

            <div className="space-y-1.5">
              {departureResults.map((dep) => {
                const best = dep.routes[0];
                if (!best) return null;
                const isSelected = dep.departure === selectedDeparture;
                const isBest = dep.departure === recommendedDeparture;
                const peakBand = FOG_BANDS[best.peakSegmentLevel];

                return (
                  <button
                    key={dep.departure}
                    type="button"
                    onClick={() => {
                      onSelectDeparture(dep.departure);
                      if (mobileOpen) onCloseMobile();
                    }}
                    className={`w-full rounded-xl border bg-white px-3 py-2.5 text-left transition duration-100 ${
                      isSelected
                        ? 'border-[#293230] ring-1 ring-[#293230]'
                        : 'border-[#DFE3E1] hover:border-[#C3C7C5]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-medium text-[#161D1C]">
                        {formatIstTime(dep.departure)}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                          isBest
                            ? 'border-[#B8D7C8] bg-[#DCEEE5] text-[#0E291F]'
                            : peakBand.badgeClass
                        }`}
                      >
                        {isBest ? 'Lower Fog' : peakBand.shortLabel}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-xs text-[#56615F]">
                      <span>{best.fogMinutes} min fog</span>
                      <span className="font-mono">Score {best.fogAvoidanceScore}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Trip Form Controls */}
        {!collapsed && activeView === 'planner' && (
          <div className="border-t border-[#DFE3E1] pt-4">
            <TripForm
              request={request}
              loading={loadingPlan}
              dataMode={dataMode}
              activeScenarioPreset={activeScenarioPreset}
              onSelectScenarioPreset={onSelectScenarioPreset}
              onSubmit={onSubmitPlan}
            />
          </div>
        )}

        {!collapsed && activeView === 'replay' && (
          <div className="rounded-xl border border-[#DFE3E1] bg-white p-3.5 text-xs leading-relaxed text-[#434846]">
            <p className="font-medium text-[#161D1C]">About Historical Replay</p>
            <p className="mt-1 text-[#56615F]">
              Replays real winter fog mornings from saved Open-Meteo forecasts so you can review
              dense fog, forecast misses, and missing data handling.
            </p>
          </div>
        )}

        {!collapsed && activeView === 'validation' && (
          <div className="rounded-xl border border-[#DFE3E1] bg-white p-3.5 text-xs leading-relaxed text-[#434846]">
            <p className="font-medium text-[#161D1C]">About Validation</p>
            <p className="mt-1 text-[#56615F]">
              Compares gridded forecasts against real Delhi airport (VIDP) METAR readings and
              reports precision, recall, and miss rates transparently.
            </p>
          </div>
        )}
      </div>

      {/* Bottom Actions */}
      <div className="space-y-2 border-t border-[#DFE3E1] p-3.5">
        {!collapsed && (
          <div className="grid grid-cols-5 gap-1.5">
            <button
              type="button"
              onClick={onShareWhatsApp}
              title="Share trip summary via WhatsApp"
              className="col-span-3 flex items-center justify-center gap-1.5 rounded-lg bg-[#1E4D3B] px-2.5 py-2 text-xs font-medium text-white transition hover:bg-[#163A2C]"
            >
              <MessageCircle className="h-3.5 w-3.5 shrink-0" />
              <span>WhatsApp</span>
            </button>

            <button
              type="button"
              onClick={onShareSummary}
              title="Copy trip summary text"
              className="col-span-2 flex items-center justify-center gap-1.5 rounded-lg border border-[#C3C7C5] bg-white px-2.5 py-2 text-xs font-medium text-[#161D1C] transition hover:bg-[#E9ECEB]"
            >
              {shareCopied ? (
                <>
                  <Check className="h-3.5 w-3.5 shrink-0 text-[#1E4D3B]" />
                  <span className="text-[#1E4D3B]">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 shrink-0 text-[#56615F]" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={onOpenApiModal}
          title="API & QA State Settings"
          className={`flex w-full items-center gap-2 rounded-lg bg-[#293230] px-3 py-2 text-xs font-medium text-white transition hover:bg-[#3F4946] ${
            collapsed ? 'justify-center px-2' : 'justify-between'
          }`}
        >
          <div className="flex items-center gap-2">
            <span
              className={`h-2 w-2 rounded-full ${
                simulatedState !== 'normal'
                  ? 'bg-[#F7E7CE]'
                  : dataMode === 'live'
                  ? isHealthy
                    ? 'bg-[#DCEEE5]'
                    : 'bg-[#FFDAD7]'
                  : 'bg-[#D9E5E2]'
              }`}
            />
            {!collapsed && (
              <span>{dataMode === 'live' ? 'Live AWS API' : 'Mock Contract'}</span>
            )}
          </div>
          {!collapsed && <Settings2 className="h-3.5 w-3.5 text-[#DBE5E1]" />}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={`hidden shrink-0 border-r border-[#C3C7C5]/80 transition-all duration-200 lg:block ${
          collapsed ? 'w-[68px]' : 'w-[296px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{sidebarBody}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#161D1C]/35 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full w-[296px] max-w-[85vw] border-r border-[#C3C7C5]">
            {sidebarBody}
          </div>
        </div>
      )}
    </>
  );
};
