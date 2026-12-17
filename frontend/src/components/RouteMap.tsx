import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Eye, Layers, Plane } from 'lucide-react';
import type { FogLevel, RouteOption, RouteSegment } from '../types/fogwindow';
import { FOG_BANDS, formatIstTime, formatVisibility } from '../utils/fogClassifier';
import { METAR_AIRPORTS } from '../mocks/corridorData';

interface RouteMapProps {
  routes: RouteOption[];
  selectedRouteId: string;
  selectedDeparture: string;
  selectedSegmentId: string | null;
  onSelectRoute: (routeId: string) => void;
  onSelectSegment: (segmentId: string) => void;
}

const BAND_ORDER: FogLevel[] = ['dense', 'moderate', 'light', 'clear', 'unknown'];

export const RouteMap: React.FC<RouteMapProps> = ({
  routes,
  selectedRouteId,
  selectedDeparture,
  selectedSegmentId,
  onSelectRoute,
  onSelectSegment,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const overlayLayerRef = useRef<L.LayerGroup | null>(null);
  const [showMetarAirports, setShowMetarAirports] = useState(true);
  const hasFittedRef = useRef(false);

  const activeRoute = routes.find((r) => r.routeId === selectedRouteId) ?? routes[0];

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [27.9, 77.6],
      zoom: 8,
      zoomControl: true,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/">CARTO</a>',
      maxZoom: 18,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;
    overlayLayerRef.current = group;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      overlayLayerRef.current = null;
    };
  }, []);

  // Re-render routes, coloured segments, markers, and optional METAR airports
  useEffect(() => {
    const map = mapInstanceRef.current;
    const group = overlayLayerRef.current;
    if (!map || !group) return;

    group.clearLayers();
    if (!routes.length) return;

    const allPoints: L.LatLngExpression[] = [];

    // 1. Draw unselected alternative routes underneath in muted slate
    routes.forEach((route) => {
      if (route.routeId === activeRoute?.routeId) return;
      const fullCoords: [number, number][] = [];
      route.segments.forEach((seg, i) => {
        if (i === 0 && seg.coordinates[0]) fullCoords.push(seg.coordinates[0]);
        if (seg.coordinates[1]) fullCoords.push(seg.coordinates[1]);
      });
      if (fullCoords.length >= 2) {
        const altLine = L.polyline(fullCoords, {
          color: '#94A3B8',
          weight: 4,
          opacity: 0.55,
          dashArray: '6 6',
        });
        altLine.bindTooltip(
          `<div class="font-sans"><strong>${route.routeName}</strong><br/>${route.fogMinutes} fog min · Score ${route.fogAvoidanceScore}/100<br/><span style="color:#99f6e4">Click to inspect route</span></div>`,
          { className: 'fog-tooltip', sticky: true }
        );
        altLine.on('click', () => onSelectRoute(route.routeId));
        altLine.addTo(group);
      }
    });

    // 2. Draw active route segments with exact visibility band colours
    if (activeRoute) {
      activeRoute.segments.forEach((seg: RouteSegment, idx: number) => {
        seg.coordinates.forEach((pt) => allPoints.push(pt));
        const band = FOG_BANDS[seg.level];
        const isSelected = seg.segmentId === selectedSegmentId;
        const isPeak = idx === activeRoute.peakSegmentIndex && seg.level !== 'clear';

        // Outer halo for peak or selected segment
        if (isSelected || isPeak) {
          L.polyline(seg.coordinates, {
            color: isSelected ? '#0F172A' : band.color,
            weight: isSelected ? 12 : 10,
            opacity: isSelected ? 0.45 : 0.25,
          }).addTo(group);
        }

        const segLine = L.polyline(seg.coordinates, {
          color: band.color,
          weight: isSelected ? 7 : 6,
          opacity: 0.95,
          dashArray: seg.level === 'unknown' ? '7 6' : undefined,
        });

        const visLabel =
          seg.visibilityM !== null
            ? formatVisibility(seg.visibilityM)
            : seg.fallbackSignal?.used
            ? 'Proxy signal (no direct vis)'
            : 'Unavailable / Stale';

        segLine.bindTooltip(
          `<div style="min-width:190px">
            <div style="font-weight:700;margin-bottom:2px">${seg.segmentName}</div>
            <div style="color:#cbd5e1;font-size:11px">ETA: <strong>${formatIstTime(
              seg.estimatedArrival
            )}</strong> · ${seg.distanceKm} km</div>
            <div style="margin-top:4px;display:flex;justify-content:space-between;gap:8px">
              <span>${band.label}</span>
              <strong>${visLabel}</strong>
            </div>
            <div style="color:#94a3b8;font-size:10px;margin-top:3px">Source: ${seg.dataSource}${
            seg.dataAgeMin !== null ? ` · Age ${seg.dataAgeMin}m` : ''
          }</div>
          </div>`,
          { className: 'fog-tooltip', sticky: true }
        );

        segLine.on('click', () => onSelectSegment(seg.segmentId));
        segLine.addTo(group);

        // Sample point dot
        L.circleMarker(seg.samplePoint, {
          radius: isSelected ? 5.5 : 3.5,
          color: '#FFFFFF',
          weight: 1.5,
          fillColor: band.color,
          fillOpacity: 1,
        }).addTo(group);
      });

      // Origin & Destination Pins
      const firstCoord = activeRoute.segments[0]?.coordinates[0];
      const lastSeg = activeRoute.segments[activeRoute.segments.length - 1];
      const lastCoord = lastSeg?.coordinates[lastSeg.coordinates.length - 1];

      if (firstCoord) {
        L.circleMarker(firstCoord, {
          radius: 8,
          color: '#FFFFFF',
          weight: 2.5,
          fillColor: '#0F766E',
          fillOpacity: 1,
        })
          .bindTooltip('<strong>Origin</strong> (Departure Point)', { className: 'fog-tooltip' })
          .addTo(group);
      }
      if (lastCoord) {
        L.circleMarker(lastCoord, {
          radius: 8,
          color: '#FFFFFF',
          weight: 2.5,
          fillColor: '#BE123C',
          fillOpacity: 1,
        })
          .bindTooltip('<strong>Destination</strong> (Agra)', { className: 'fog-tooltip' })
          .addTo(group);
      }
    }

    // 3. Optional Airport METAR Reference Markers
    if (showMetarAirports) {
      METAR_AIRPORTS.forEach((ap) => {
        const marker = L.circleMarker([ap.lat, ap.lng], {
          radius: 6,
          color: '#1E293B',
          weight: 2,
          fillColor: '#38BDF8',
          fillOpacity: 0.9,
        });
        marker.bindTooltip(
          `<div><strong>METAR ${ap.icao}</strong><br/>${ap.name}<br/><span style="color:#fde68a;font-size:10px">Validation reference only — not highway visibility</span></div>`,
          { className: 'fog-tooltip' }
        );
        marker.addTo(group);
      });
    }

    if (allPoints.length >= 2 && !hasFittedRef.current) {
      map.fitBounds(L.latLngBounds(allPoints), { padding: [36, 36] });
      hasFittedRef.current = true;
    }
  }, [routes, activeRoute, selectedSegmentId, showMetarAirports, onSelectRoute, onSelectSegment]);

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {/* Map Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
        <div>
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-teal-600" />
            <h3 className="text-sm font-bold text-slate-900">
              Time-Aware Segment Visibility Map
            </h3>
          </div>
          <p className="text-xs text-slate-500">
            Showing <strong className="text-slate-700">{activeRoute?.routeName ?? 'Route'}</strong>{' '}
            for departure{' '}
            <span className="font-mono font-semibold text-teal-700">
              {formatIstTime(selectedDeparture)}
            </span>{' '}
            (evaluated at each segment&apos;s estimated arrival time)
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowMetarAirports((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
              showMetarAirports
                ? 'border-sky-200 bg-sky-50 text-sky-800'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Plane className="h-3.5 w-3.5" />
            METAR Refs
          </button>
          <button
            type="button"
            onClick={() => {
              if (!mapInstanceRef.current || !activeRoute?.segments.length) return;
              const pts = activeRoute.segments.flatMap((s) => s.coordinates);
              if (pts.length >= 2) {
                mapInstanceRef.current.fitBounds(L.latLngBounds(pts), { padding: [36, 36] });
              }
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
          >
            <Eye className="h-3.5 w-3.5" />
            Fit Corridor
          </button>
        </div>
      </div>

      {/* Map Canvas */}
      <div className="relative h-[340px] w-full sm:h-[400px]">
        <div ref={mapContainerRef} className="h-full w-full" />

        {/* Segment Legend Overlay */}
        <div className="pointer-events-auto absolute bottom-3 left-3 z-[400] max-w-[92%] rounded-xl border border-slate-200/90 bg-white/95 p-2.5 shadow-md backdrop-blur">
          <div className="mb-1.5 flex items-center justify-between gap-3">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Visibility Bands (Heuristic)
            </span>
            <span className="text-[10px] text-slate-400">Click segment to inspect</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {BAND_ORDER.map((lvl) => {
              const b = FOG_BANDS[lvl];
              return (
                <div key={lvl} className="flex items-center gap-1.5 text-[11px] text-slate-700">
                  <span
                    className={`inline-block h-2.5 w-4 rounded-sm ${
                      lvl === 'unknown' ? 'border border-dashed border-slate-500 bg-slate-200' : ''
                    }`}
                    style={lvl === 'unknown' ? undefined : { backgroundColor: b.color }}
                  />
                  <span className="font-semibold">{b.shortLabel}</span>
                  <span className="text-slate-400">{b.visibilityRange}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
