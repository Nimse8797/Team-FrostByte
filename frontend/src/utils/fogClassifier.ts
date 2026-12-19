import type {
  AdviceType,
  ConfidenceLevel,
  FallbackSignal,
  FogLevel,
  PlanPreferences,
  RouteOption,
  RouteSegment,
} from '../types/fogwindow';

export const FOG_BANDS: Record<
  FogLevel,
  {
    label: string;
    shortLabel: string;
    visibilityRange: string;
    weightLabel: string;
    weight: number | null;
    color: string;
    bgClass: string;
    textClass: string;
    borderClass: string;
    badgeClass: string;
  }
> = {
  dense: {
    label: 'Dense Fog',
    shortLabel: 'Dense',
    visibilityRange: '< 200 m',
    weightLabel: '1.0',
    weight: 1.0,
    color: '#8A1B1E',
    bgClass: 'bg-[#FFDAD7]',
    textClass: 'text-[#410004]',
    borderClass: 'border-[#F2B8B5]',
    badgeClass: 'bg-[#FFDAD7] text-[#8A1B1E] border-[#F2B8B5]',
  },
  moderate: {
    label: 'Moderate Fog',
    shortLabel: 'Moderate',
    visibilityRange: '200 – 499 m',
    weightLabel: '0.7',
    weight: 0.7,
    color: '#854D0E',
    bgClass: 'bg-[#F7E7CE]',
    textClass: 'text-[#3B2004]',
    borderClass: 'border-[#E6CEA8]',
    badgeClass: 'bg-[#F7E7CE] text-[#854D0E] border-[#E6CEA8]',
  },
  light: {
    label: 'Light Fog / Mist',
    shortLabel: 'Light',
    visibilityRange: '500 – 999 m',
    weightLabel: '0.3',
    weight: 0.3,
    color: '#A16207',
    bgClass: 'bg-[#F7E7CE]/75',
    textClass: 'text-[#3B2004]',
    borderClass: 'border-[#E6CEA8]',
    badgeClass: 'bg-[#F7E7CE]/75 text-[#854D0E] border-[#E6CEA8]',
  },
  clear: {
    label: 'Clear',
    shortLabel: 'Clear',
    visibilityRange: '≥ 1,000 m',
    weightLabel: '0.0',
    weight: 0.0,
    color: '#1E4D3B',
    bgClass: 'bg-[#DCEEE5]',
    textClass: 'text-[#0E291F]',
    borderClass: 'border-[#B8D7C8]',
    badgeClass: 'bg-[#DCEEE5] text-[#1E4D3B] border-[#B8D7C8]',
  },
  unknown: {
    label: 'Unknown / Stale',
    shortLabel: 'Unknown',
    visibilityRange: 'Unavailable',
    weightLabel: 'N/A',
    weight: null,
    color: '#56615F',
    bgClass: 'bg-[#E9ECEB]',
    textClass: 'text-[#434846]',
    borderClass: 'border-[#C3C7C5]',
    badgeClass: 'bg-[#E9ECEB] text-[#434846] border-[#C3C7C5]',
  },
};

export const LEVEL_SEVERITY_ORDER: Record<FogLevel, number> = {
  clear: 0,
  light: 1,
  moderate: 2,
  dense: 3,
  unknown: 2, // Treat missing data cautiously rather than clear
};

/**
 * Deterministic visibility classifier per Section 3 of the FogWindow specification.
 * This is a project heuristic and not an official road-safety standard.
 */
export function classifyVisibility(
  visibilityM: number | null,
  fallback?: FallbackSignal,
  isStale = false
): { level: FogLevel; fogWeight: number | null } {
  if (isStale) {
    return { level: 'unknown', fogWeight: null };
  }
  if (visibilityM !== null && Number.isFinite(visibilityM)) {
    if (visibilityM < 200) return { level: 'dense', fogWeight: 1.0 };
    if (visibilityM < 500) return { level: 'moderate', fogWeight: 0.7 };
    if (visibilityM < 1000) return { level: 'light', fogWeight: 0.3 };
    return { level: 'clear', fogWeight: 0.0 };
  }

  // Fallback signal: humidity >= 95%, temp within 1°C of dew point, wind < 2 m/s
  if (fallback?.used) {
    const tempDewDiff = Math.abs(fallback.tempC - fallback.dewPointC);
    if (fallback.humidityPct >= 95 && tempDewDiff <= 1.0 && fallback.windMs < 2.0) {
      return { level: 'moderate', fogWeight: 0.7 };
    }
    return { level: 'light', fogWeight: 0.3 };
  }

  return { level: 'unknown', fogWeight: null };
}

export function computeRouteMetrics(
  segments: RouteSegment[],
  baselineDurationMin: number,
  prefs: PlanPreferences,
  minorRoadPenaltyMin = 0
): Pick<
  RouteOption,
  | 'fogMinutes'
  | 'fogAdjustedMin'
  | 'fogAvoidanceScore'
  | 'compositeExposureScore'
  | 'peakSegmentLevel'
  | 'peakSegmentName'
  | 'peakSegmentIndex'
> {
  let fogMinutes = 0;
  let peakLevel: FogLevel = 'clear';
  let peakSeverity = -1;
  let peakSegmentName = segments[0]?.segmentName ?? 'N/A';
  let peakSegmentIndex = 0;
  let maxSegmentWeight = 0;

  segments.forEach((seg, idx) => {
    const effectiveWeight = seg.fogWeight ?? 0.5; // Conservative penalty for unknown segments in score
    if (seg.fogWeight !== null) {
      fogMinutes += seg.travelMin * seg.fogWeight;
    }
    if (effectiveWeight > maxSegmentWeight) {
      maxSegmentWeight = effectiveWeight;
    }
    const sev = LEVEL_SEVERITY_ORDER[seg.level];
    if (sev > peakSeverity) {
      peakSeverity = sev;
      peakLevel = seg.level;
      peakSegmentName = seg.segmentName;
      peakSegmentIndex = idx;
    }
  });

  const roundedFogMinutes = Math.round(fogMinutes);
  const penalty = prefs.includeMinorRoadPenalty ? minorRoadPenaltyMin : 0;
  const penalisedFog = fogMinutes + penalty;

  const rawScore = 100 * (1 - penalisedFog / Math.max(baselineDurationMin, 1));
  const fogAvoidanceScore = Math.max(0, Math.min(100, Math.round(rawScore)));

  // 70% duration-weighted exposure + 30% peak-segment risk (normalized to 0–100 exposure scale)
  const durationExposureRatio = Math.min(1, penalisedFog / Math.max(baselineDurationMin, 1));
  const compositeExposureScore = Math.round((0.7 * durationExposureRatio + 0.3 * maxSegmentWeight) * 100);

  const fogAdjustedMin = Math.round(baselineDurationMin + prefs.alphaSlowdown * fogMinutes);

  return {
    fogMinutes: roundedFogMinutes,
    fogAdjustedMin,
    fogAvoidanceScore,
    compositeExposureScore,
    peakSegmentLevel: peakLevel,
    peakSegmentName,
    peakSegmentIndex,
  };
}

export function evaluatePostponeAdvice(
  bestExposureMinutes: number | null,
  coveragePct: number,
  prefs: PlanPreferences
): { advice: AdviceType; confidence: ConfidenceLevel } {
  const confidence: ConfidenceLevel =
    coveragePct >= 90 ? 'high' : coveragePct >= 75 ? 'medium' : 'low';

  if (
    coveragePct < prefs.minCoveragePct ||
    bestExposureMinutes === null ||
    bestExposureMinutes > prefs.maxExposureMinutes
  ) {
    return { advice: 'postpone_or_reassess', confidence };
  }
  return { advice: 'proceed_with_care', confidence };
}

export function formatIstTime(isoString: string | null | undefined): string {
  if (!isoString) return '—';
  // Extract HH:MM directly if ISO has +05:30 to avoid browser local timezone drift
  const match = isoString.match(/T(\d{2}:\d{2})/);
  if (match) {
    return `${match[1]} IST`;
  }
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return (
    date.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'Asia/Kolkata',
    }) + ' IST'
  );
}

export function formatIstDateTime(isoString: string | null | undefined): string {
  if (!isoString) return '—';
  const match = isoString.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
  if (match) {
    return `${match[1]} · ${match[2]} IST`;
  }
  return isoString;
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h <= 0) return `${m}m`;
  return `${h}h ${m.toString().padStart(2, '0')}m`;
}

export function formatVisibility(visibilityM: number | null): string {
  if (visibilityM === null) return 'Unavailable';
  if (visibilityM >= 1000) {
    return `${(visibilityM / 1000).toFixed(1)} km`;
  }
  return `${Math.round(visibilityM)} m`;
}
