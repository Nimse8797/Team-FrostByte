import React from 'react';
import { Menu, PanelRight, Trees } from 'lucide-react';
import type { AppView } from '../types/fogwindow';

interface TopNavProps {
  activeView: AppView;
  originLabel: string;
  destinationLabel: string;
  inspectorOpen: boolean;
  onToggleMobileMenu: () => void;
  onToggleInspector: () => void;
}

export const TopNav: React.FC<TopNavProps> = ({
  activeView,
  originLabel,
  destinationLabel,
  inspectorOpen,
  onToggleMobileMenu,
  onToggleInspector,
}) => {
  const viewTitle =
    activeView === 'planner'
      ? `${originLabel.split('(')[0].trim()} → ${destinationLabel.split('(')[0].trim()}`
      : activeView === 'replay'
      ? 'Historical Fog Morning Replay'
      : 'Forecast Validation (METAR)';

  return (
    <header className="sticky top-0 z-20 border-b border-[#C3C7C5]/80 bg-[#F6F8F7]/90 backdrop-blur-md">
      <div className="flex items-center justify-between gap-4 px-5 py-3 sm:px-8">
        {/* Left: Mobile Menu Toggle + Calm Corridor Context */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onToggleMobileMenu}
            aria-label="Open navigation menu"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#C3C7C5] bg-white text-[#293230] transition hover:bg-[#E9ECEB] lg:hidden"
          >
            <Menu className="h-4 w-4" />
          </button>

          <div className="flex items-center gap-2 lg:hidden">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#293230] text-white">
              <Trees className="h-4 w-4" />
            </div>
            <span className="font-display text-sm font-semibold text-[#161D1C]">FogWindow</span>
          </div>

          <div className="hidden items-center gap-2.5 sm:flex">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFDAD7] px-2.5 py-0.5 text-xs font-medium text-[#8A1B1E]">
              Winter Travel Watch
            </span>
            <span className="text-sm font-medium text-[#434846]">{viewTitle}</span>
          </div>
        </div>

        {/* Right: Clean Inspector Toggle */}
        <div className="flex items-center gap-2">
          {activeView !== 'validation' && (
            <button
              type="button"
              onClick={onToggleInspector}
              className={`hidden items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition xl:inline-flex ${
                inspectorOpen
                  ? 'border-[#293230] bg-[#293230] text-white'
                  : 'border-[#C3C7C5] bg-white text-[#161D1C] hover:bg-[#E9ECEB]'
              }`}
            >
              <PanelRight className="h-3.5 w-3.5" />
              <span>Inspector</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
