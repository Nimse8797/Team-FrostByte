import { CORRIDOR_BOUNDS } from '../mocks/corridorData';
import type { GeoPoint } from '../types/fogwindow';

export function isWithinCorridorBounds(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= CORRIDOR_BOUNDS.latMin &&
    lat <= CORRIDOR_BOUNDS.latMax &&
    lng >= CORRIDOR_BOUNDS.lngMin &&
    lng <= CORRIDOR_BOUNDS.lngMax
  );
}

interface NominatimHit {
  lat: string;
  lon: string;
  name?: string;
  display_name?: string;
  address?: {
    city?: string;
    town?: string;
    village?: string;
    state_district?: string;
    state?: string;
  };
}

function formatPlaceLabel(hit: NominatimHit): string {
  const rawName = hit.name?.trim();
  const locality =
    hit.address?.city ?? hit.address?.town ?? hit.address?.village ?? hit.address?.state_district;
  if (rawName && locality && rawName.toLowerCase() !== locality.toLowerCase()) {
    return `${rawName} (${locality})`;
  }
  if (rawName) return rawName;
  const parts = (hit.display_name ?? '')
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  return parts.slice(0, 2).join(', ') || 'Selected point';
}

export async function searchCorridorPlaces(
  query: string,
  signal?: AbortSignal
): Promise<GeoPoint[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const viewbox = `${CORRIDOR_BOUNDS.lngMin},${CORRIDOR_BOUNDS.latMax},${CORRIDOR_BOUNDS.lngMax},${CORRIDOR_BOUNDS.latMin}`;
  const url =
    `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=6&countrycodes=in` +
    `&viewbox=${encodeURIComponent(viewbox)}&bounded=1&q=${encodeURIComponent(trimmed)}`;

  const res = await fetch(url, {
    signal,
    headers: {
      Accept: 'application/json',
    },
  });
  if (!res.ok) {
    throw new Error(`Place lookup returned HTTP ${res.status}`);
  }

  const data = (await res.json()) as NominatimHit[];
  const seen = new Set<string>();
  const results: GeoPoint[] = [];

  for (const hit of data) {
    const lat = Number(hit.lat);
    const lng = Number(hit.lon);
    if (!isWithinCorridorBounds(lat, lng)) continue;

    const label = formatPlaceLabel(hit);
    const key = `${label.toLowerCase()}:${lat.toFixed(3)},${lng.toFixed(3)}`;
    if (seen.has(key)) continue;
    seen.add(key);

    results.push({
      label,
      lat: Number(lat.toFixed(4)),
      lng: Number(lng.toFixed(4)),
    });
  }

  return results;
}
