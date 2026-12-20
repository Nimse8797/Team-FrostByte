import type { PlanResponse } from '../types/fogwindow';
import { formatIstTime } from './fogClassifier';

export function buildHindiTripSummary(
  plan: PlanResponse,
  labels?: { originLabel?: string; destinationLabel?: string }
): string {
  const origin = (labels?.originLabel ?? 'नई दिल्ली').split('(')[0].trim();
  const destination = (labels?.destinationLabel ?? 'आगरा').split('(')[0].trim();
  const replayPrefix = plan.isHistoricalReplay
    ? 'यह ऐतिहासिक डेमो डेटा है, लाइव मौसम नहीं। '
    : '';
  const summaryLabel = plan.isHistoricalReplay ? 'ऐतिहासिक रीप्ले सारांश' : 'फ़ॉगविंडो सारांश';

  if (plan.advice === 'postpone_or_reassess') {
    return (
      `${replayPrefix}फ़ॉगविंडो ${plan.isHistoricalReplay ? 'डेमो ' : ''}सलाह (${origin} से ${destination}): अभी यात्रा स्थगित करने या बाद में फिर जांचने की सलाह है। ` +
      `वेदर कवरेज ${plan.quality.weatherCoveragePct} प्रतिशत है। मौसम की स्थिति बदल सकती है।`
    );
  }

  const depIst = formatIstTime(plan.recommendation.departure).replace(' IST', '');
  const recDep = plan.recommendation.departure
    ? plan.results.find((r) => r.departure === plan.recommendation.departure)
    : undefined;
  const recRoute =
    recDep?.routes.find((r) => r.routeId === plan.recommendation.routeId) ?? recDep?.routes[0];
  const routeName = plan.recommendation.routeName ?? recRoute?.routeName ?? 'सुझाया गया मार्ग';
  const fogMin = recRoute?.fogMinutes;

  const exposureClause =
    typeof fogMin === 'number'
      ? `अनुमानित कोहरा समय ${fogMin} मिनट है। `
      : '';

  return (
    `${replayPrefix}${summaryLabel} (${origin} से ${destination}): सुबह ${depIst} बजे ${routeName} से प्रस्थान में कम कोहरे की संभावना है। ` +
    `${exposureClause}मौसम की स्थिति बदल सकती है।`
  );
}

export function base64ToAudioBlob(base64: string, contentType = 'audio/mpeg'): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: contentType });
}
