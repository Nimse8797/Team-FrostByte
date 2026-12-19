import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { LocateFixed, Map as MapIcon, Plane, ZoomIn } from 'lucide-react';
import type { FogLevel, RouteOption, RouteSegment } from '../types/fogwindow';
import { FOG_BANDS, formatIstTime, formatVisibility } from '../utils/fogClassifier';
import { METAR_AIRPORTS } from '../mocks/corridorData';

export interface MapZoomRequest {
  target: 'overview' | 'peak' | 'segment';
  segmentId?: string;
  nonce: number;
}

interface RouteMapProps {
  routes: RouteOption[];
  selectedRouteId: string;
  selectedDeparture: string;
  selectedSegmentId: string | null;
  zoomRequest?: MapZoomRequest | null;
  onSelectRoute: (routeId: string) => void;
  onSelectSegment: (segmentId: string) => void;
}

const BAND_ORDER: FogLevel[] = ['dense', 'moderate', 'light', 'clear', 'unknown'];

export const RouteMap: React.FC<RouteMapProps> = ({
  routes,
  selectedRouteId,
  selectedDeparture,
  selectedSegmentId,
  zoomRequest,
  onSelectRoute,
  onSelectSegment,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const overlayLayerRef = useRef<L.LayerGroup | null>(null);
  const [showMetarAirports, setShowMetarAirports] = useState(true);
  const [zoomMode, setZoomMode] = useState<'overview' | 'peak' | 'segment'>('overview');
  const hasFittedRef = useRef(false);

  const activeRoute = routes.find((r) => r.routeId === selectedRouteId) ?? routes[0];
  const peakSegment = activeRoute?.segments[activeRoute.peakSegmentIndex] ?? null;
  const selectedSegment =
    activeRoute?.segments.find((s) => s.segmentId === selectedSegmentId) ?? null;

  const zoomToBoundsAnimated = (coords: [number, number][], maxZoom = 11) => {
    const map = mapInstanceRef.current;
    if (!map || coords.length < 1) return;
    if (coords.length === 1) {
      map.flyTo(coords[0], maxZoom, { duration: 0.65 });
      return;
    }
    map.flyToBounds(L.latLngBounds(coords), {
      padding: [48, 48],
      maxZoom,
      duration: 0.65,
    });
  };

  const handleOverviewZoom = () => {
    if (!activeRoute?.segments.length) return;
    const pts = activeRoute.segments.flatMap((s) => s.coordinates);
    zoomToBoundsAnimated(pts, 9);
    setZoomMode('overview');
  };

  const handlePeakZoom = () => {
    if (!peakSegment) return;
    onSelectSegment(peakSegment.segmentId);
    zoomToBoundsAnimated(peakSegment.coordinates, 11);
    setZoomMode('peak');
  };

  const handleSegmentZoom = (seg: RouteSegment | null) => {
    if (!seg) return;
    zoomToBoundsAnimated(seg.coordinates, 12);
    setZoomMode('segment');
  };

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

  useEffect(() => {
    if (!zoomRequest || !activeRoute) return;
    if (zoomRequest.target === 'overview') {
      handleOverviewZoom();
    } else if (zoomRequest.target === 'peak') {
      handlePeakZoom();
    } else if (zoomRequest.target === 'segment' && zoomRequest.segmentId) {
      const seg = activeRoute.segments.find((s) => s.segmentId === zoomRequest.segmentId);
      if (seg) {
        handleSegmentZoom(seg);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoomRequest]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    const group = overlayLayerRef.current;
    if (!map || !group) return;

    group.clearLayers();
    if (!routes.length) return;

    const allPoints: L.LatLngExpression[] = [];

    routes.forEach((route) => {
      if (route.routeId === activeRoute?.routeId) return;
      const fullCoords: [number, number][] = [];
      route.segments.forEach((seg, i) => {
        if (i === 0 && seg.coordinates[0]) fullCoords.push(seg.coordinates[0]);
        if (seg.coordinates[1]) fullCoords.push(seg.coordinates[1]);
      });
      if (fullCoords.length >= 2) {
        const altLine = L.polyline(fullCoords, {
          color: '#737876',
          weight: 3.5,
          opacity: 0.55,
          dashArray: '6 6',
        });
        altLine.bindTooltip(
          `<div><strong>${route.routeName}</strong><br/>${route.fogMinutes} fog min · Score ${route.fogAvoidanceScore}/100<br/><span style="color:#DCEEE5">Click to inspect route</span></div>`,
          { className: 'fog-tooltip', sticky: true }
        );
        altLine.on('click', () => onSelectRoute(route.routeId));
        altLine.addTo(group);
      }
    });

    if (activeRoute) {
      activeRoute.segments.forEach((seg: RouteSegment, idx: number) => {
        seg.coordinates.forEach((pt) => allPoints.push(pt));
        const band = FOG_BANDS[seg.level];
        const isSelected = seg.segmentId === selectedSegmentId;
        const isPeak = idx === activeRoute.peakSegmentIndex && seg.level !== 'clear';

        if (seg.level === 'dense' || seg.level === 'moderate') {
          L.circle(seg.samplePoint, {
            radius: seg.level === 'dense' ? 6000 : 4000,
            color: 'transparent',
            fillColor: band.color,
            fillOpacity: isSelected ? 0.22 : 0.13,
            interactive: false,
          }).addTo(group);
        }

        if (isSelected || isPeak) {
          L.polyline(seg.coordinates, {
            color: isSelected ? '#293230' : band.color,
            weight: isSelected ? 12 : 9.5,
            opacity: isSelected ? 0.3 : 0.2,
          }).addTo(group);
        }

        const segLine = L.polyline(seg.coordinates, {
          color: band.color,
          weight: isSelected ? 7 : 5.5,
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
            <div style="font-weight:600;margin-bottom:2px">${seg.segmentName}</div>
            <div style="color:#DBE5E1;font-size:11px">ETA ${formatIstTime(
              seg.estimatedArrival
            )} · ${seg.distanceKm} km</div>
            <div style="margin-top:4px;display:flex;justify-content:space-between;gap:8px">
              <span>${band.label}</span>
              <strong>${visLabel}</strong>
            </div>
            <div style="color:#DCEEE5;font-size:10px;margin-top:3px">Click segment to zoom</div>
          </div>`,
          { className: 'fog-tooltip', sticky: true }
        );

        segLine.on('click', () => {
          onSelectSegment(seg.segmentId);
          handleSegmentZoom(seg);
        });
        segLine.addTo(group);

        L.circleMarker(seg.samplePoint, {
          radius: isSelected ? 5.5 : 3.5,
          color: '#FFFFFF',
          weight: isSelected ? 2 : 1.5,
          fillColor: isSelected ? '#293230' : band.color,
          fillOpacity: 1,
        }).addTo(group);
      });

      const firstCoord = activeRoute.segments[0]?.coordinates[0];
      const lastSeg = activeRoute.segments[activeRoute.segments.length - 1];
      const lastCoord = lastSeg?.coordinates[lastSeg.coordinates.length - 1];

      if (firstCoord) {
        L.circleMarker(firstCoord, {
          radius: 7.5,
          color: '#FFFFFF',
          weight: 2.5,
          fillColor: '#293230',
          fillOpacity: 1,
        })
          .bindTooltip('<strong>Origin</strong>', { className: 'fog-tooltip' })
          .addTo(group);
      }
      if (lastCoord) {
        L.circleMarker(lastCoord, {
          radius: 7.5,
          color: '#FFFFFF',
          weight: 2.5,
          fillColor: '#8A1B1E',
          fillOpacity: 1,
        })
          .bindTooltip('<strong>Destination</strong>', { className: 'fog-tooltip' })
          .addTo(group);
      }
    }

    if (showMetarAirports) {
      METAR_AIRPORTS.forEach((ap) => {
        const marker = L.circleMarker([ap.lat, ap.lng], {
          radius: 5.5,
          color: '#293230',
          weight: 2,
          fillColor: '#D9E5E2',
          fillOpacity: 0.95,
        });
        marker.bindTooltip(
          `<div><strong>METAR ${ap.icao}</strong><br/>${ap.name}<br/><span style="color:#F7E7CE;font-size:10px">Validation reference only</span></div>`,
          { className: 'fog-tooltip' }
        );
        marker.addTo(group);
      });
    }

    if (allPoints.length >= 2 && !hasFittedRef.current) {
      map.fitBounds(L.latLngBounds(allPoints), { padding: [36, 36] });
      hasFittedRef.current = true;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routes, activeRoute, selectedSegmentId, showMetarAirports]);

  return (
    <div className="animate-zoom-in overflow-hidden rounded-xl border border-[#C3C7C5] bg-white">
      {/* Clean Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DFE3E1] px-5 py-3.5">
        <div>
          <div className="flex items-center gap-2">
            <MapIcon className="h-4 w-4 text-[#293230]" />
            <h2 className="font-display text-base font-semibold text-[#161D1C]">
              Interactive Corridor Fog Map
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-[#56615F]">
            <span className="font-medium text-[#161D1C]">{activeRoute?.routeName ?? 'Route'}</span> ·{' '}
            <span className="font-mono text-[#293230]">{formatIstTime(selectedDeparture)}</span> ·
            Click any segment to zoom
          </p>
        </div>

        {/* Zoom Quick-Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleOverviewZoom}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
              zoomMode === 'overview'
                ? 'border-[#293230] bg-[#293230] text-white'
                : 'border-[#C3C7C5] bg-[#F6F8F7] text-[#434846] hover:bg-[#E9ECEB]'
            }`}
          >
            <LocateFixed className="h-3 w-3" />
            Overview 1×
          </button>

          {peakSegment && (
            <button
              type="button"
              onClick={handlePeakZoom}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                zoomMode === 'peak'
                  ? 'border-[#8A1B1E] bg-[#FFDAD7] text-[#410004]'
                  : 'border-[#F2B8B5] bg-white text-[#8A1B1E] hover:bg-[#FFDAD7]/60'
              }`}
            >
              <ZoomIn className="h-3 w-3" />
              Peak Fog 2×
            </button>
          )}

          {selectedSegment && (
            <button
              type="button"
              onClick={() => handleSegmentZoom(selectedSegment)}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                zoomMode === 'segment'
                  ? 'border-[#1E4D3B] bg-[#DCEEE5] text-[#0E291F]'
                  : 'border-[#B8D7C8] bg-white text-[#1E4D3B] hover:bg-[#DCEEE5]/60'
              }`}
            >
              <ZoomIn className="h-3 w-3" />
              Selected 2×
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowMetarAirports((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
              showMetarAirports
                ? 'border-[#B8D7C8] bg-[#D9E5E2] text-[#131D1C]'
                : 'border-[#C3C7C5] bg-white text-[#56615F] hover:bg-[#F6F8F7]'
            }`}
          >
            <Plane className="h-3 w-3" />
            METAR
          </button>
        </div>
      </div>

      {/* Map Canvas */}
      <div className="relative h-[360px] w-full sm:h-[410px]">
        <div ref={mapContainerRef} className="h-full w-full" />

        {/* Clean Bottom Legend Bar */}
        <div className="pointer-events-auto absolute bottom-3 left-3 z-[400] max-w-[93%] rounded-xl border border-[#C3C7C5] bg-[#F6F8F7]/95 px-3 py-2 backdrop-blur">
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1">
            {BAND_ORDER.map((lvl) => {
              const b = FOG_BANDS[lvl];
              return (
                <div key={lvl} className="flex items-center gap-1.5 text-xs text-[#161D1C]">
                  <span
                    className={`inline-block h-2.5 w-3 rounded-full ${
                      lvl === 'unknown' ? 'border border-dashed border-[#56615F] bg-[#E9ECEB]' : ''
                    }`}
                    style={lvl === 'unknown' ? undefined : { backgroundColor: b.color }}
                  />
                  <span className="font-medium">{b.shortLabel}</span>
                  <span className="text-[11px] text-[#56615F]">({b.visibilityRange})</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
