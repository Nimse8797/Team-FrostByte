import type { PlanRequest, PlanResponse } from '../types/fogwindow';
import { formatIstTime } from './fogClassifier';

export function buildTripSummaryText(plan: PlanResponse, request: PlanRequest): string {
  const origin = request.origin.label.split('(')[0].trim();
  const destination = request.destination.label.split('(')[0].trim();
  const headerPrefix = plan.isHistoricalReplay ? '[HISTORICAL REPLAY · DEMO DATA] ' : '';

  const recDep = plan.recommendation.departure
    ? plan.results.find((r) => r.departure === plan.recommendation.departure)
    : undefined;
  const recRoute =
    recDep?.routes.find((r) => r.routeId === plan.recommendation.routeId) ?? recDep?.routes[0];

  const lines: string[] = [
    `${headerPrefix}*FogWindow Trip Summary*`,
    `Corridor: ${origin} -> ${destination}`,
  ];

  if (plan.advice === 'postpone_or_reassess') {
    lines.push('Advisory: Postpone or reassess later');
    lines.push(`Reason: ${plan.recommendation.reason}`);
  } else {
    const depLabel = formatIstTime(plan.recommendation.departure);
    const routeLabel = plan.recommendation.routeName ?? recRoute?.routeName ?? 'Recommended route';
    lines.push(`Suggested departure: *${depLabel}* via *${routeLabel}*`);
    if (recRoute) {
      lines.push(
        `Predicted fog exposure: ${recRoute.fogMinutes} min · Est. drive: ${recRoute.durationMin} min (${recRoute.distanceKm} km) · Avoidance score: ${recRoute.fogAvoidanceScore}/100`
      );
    }
    lines.push(`Details: ${plan.recommendation.reason}`);
  }

  lines.push(
    `Confidence: ${plan.quality.confidence} (${plan.quality.weatherCoveragePct}% weather coverage)`
  );
  lines.push('Note: Forecast conditions may change (not a guaranteed ETA).');

  if (typeof window !== 'undefined' && window.location?.origin && !window.location.origin.startsWith('null')) {
    lines.push(`View planner: ${window.location.origin}`);
  }

  return lines.join('\n');
}

export function buildWhatsAppShareUrl(summaryText: string): string {
  return `https://wa.me/?text=${encodeURIComponent(summaryText)}`;
}
