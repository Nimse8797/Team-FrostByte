import React from 'react';

const FLAKES = Array.from({ length: 24 }, (_, i) => {
  const leftPct = (i * 41 + 7) % 97;
  const sizePx = i % 5 === 0 ? 4.5 : i % 2 === 0 ? 3 : 2;
  const durationSec = 12 + (i % 6) * 2.5;
  const delaySec = -((i * 1.9) % 16);
  const driftPx = (i % 2 === 0 ? 1 : -1) * (8 + (i % 4) * 5);
  const opacity = i % 3 === 0 ? 0.55 : 0.35;
  return { id: i, leftPct, sizePx, durationSec, delaySec, driftPx, opacity };
});

export const SnowfallOverlay: React.FC = () => {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-30 overflow-hidden">
      {FLAKES.map((f) => (
        <span
          key={f.id}
          className="snowflake-particle bg-white shadow-[0_0_5px_rgba(217,229,226,0.9)] ring-1 ring-[#C3C7C5]/40"
          style={
            {
              left: `${f.leftPct}%`,
              width: `${f.sizePx}px`,
              height: `${f.sizePx}px`,
              '--flake-duration': `${f.durationSec}s`,
              '--flake-delay': `${f.delaySec}s`,
              '--flake-drift': `${f.driftPx}px`,
              '--flake-opacity': `${f.opacity}`,
            } as React.CSSProperties
          }
        />
      ))}

      {/* Subtle alpine snowdrift contour along the bottom edge */}
      <svg
        viewBox="0 0 1440 28"
        preserveAspectRatio="none"
        className="absolute bottom-0 left-0 h-3.5 w-full opacity-90"
      >
        <path
          d="M0,16 C160,24 320,10 480,17 C640,24 800,11 960,17 C1120,23 1280,10 1440,17 L1440,28 L0,28 Z"
          fill="#D9E5E2"
        />
        <path
          d="M0,20 C180,14 360,25 540,19 C720,13 900,25 1080,19 C1260,14 1380,22 1440,20 L1440,28 L0,28 Z"
          fill="#F6F8F7"
        />
      </svg>
    </div>
  );
};
