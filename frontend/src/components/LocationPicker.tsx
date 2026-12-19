import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Globe, MapPin, Navigation, Search, X } from 'lucide-react';
import type { GeoPoint } from '../types/fogwindow';
import { CORRIDOR_BOUNDS, CORRIDOR_PLACES } from '../mocks/corridorData';
import { isWithinCorridorBounds, searchCorridorPlaces } from '../services/geocoding';

interface LocationPickerProps {
  id: string;
  label: string;
  variant: 'origin' | 'destination';
  value: GeoPoint;
  onChange: (point: GeoPoint) => void;
}

export const LocationPicker: React.FC<LocationPickerProps> = ({
  id,
  label,
  variant,
  value,
  onChange,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [remoteHits, setRemoteHits] = useState<GeoPoint[]>([]);
  const [searchingRemote, setSearchingRemote] = useState(false);
  const [remoteError, setRemoteError] = useState<string | null>(null);

  const [showCustomCoords, setShowCustomCoords] = useState(false);
  const [customLabel, setCustomLabel] = useState('');
  const [customLat, setCustomLat] = useState(value.lat.toFixed(4));
  const [customLng, setCustomLng] = useState(value.lng.toFixed(4));
  const [coordError, setCoordError] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const localMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return CORRIDOR_PLACES;
    return CORRIDOR_PLACES.filter(
      (p) => p.label.toLowerCase().includes(q) || p.region.toLowerCase().includes(q)
    );
  }, [query]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!open || trimmed.length < 3) {
      setRemoteHits([]);
      setRemoteError(null);
      setSearchingRemote(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearchingRemote(true);
      setRemoteError(null);
      try {
        const hits = await searchCorridorPlaces(trimmed, controller.signal);
        setRemoteHits(hits);
      } catch (err) {
        if (controller.signal.aborted) return;
        setRemoteHits([]);
        setRemoteError(err instanceof Error ? err.message : 'Unable to search OpenStreetMap');
      } finally {
        if (!controller.signal.aborted) {
          setSearchingRemote(false);
        }
      }
    }, 450);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, query]);

  const selectPoint = (pt: GeoPoint) => {
    onChange(pt);
    setOpen(false);
    setQuery('');
    setShowCustomCoords(false);
    setCoordError(null);
  };

  const applyCustomCoords = () => {
    const lat = Number(customLat);
    const lng = Number(customLng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      setCoordError('Enter valid numeric latitude and longitude.');
      return;
    }
    if (!isWithinCorridorBounds(lat, lng)) {
      setCoordError(
        `Keep coordinates inside ${CORRIDOR_BOUNDS.latMin}–${CORRIDOR_BOUNDS.latMax}°N, ${CORRIDOR_BOUNDS.lngMin}–${CORRIDOR_BOUNDS.lngMax}°E for live routing.`
      );
      return;
    }
    selectPoint({
      label: customLabel.trim() || `Custom (${lat.toFixed(3)}°N, ${lng.toFixed(3)}°E)`,
      lat: Number(lat.toFixed(4)),
      lng: Number(lng.toFixed(4)),
    });
  };

  const Icon = variant === 'origin' ? MapPin : Navigation;
  const iconColor = variant === 'origin' ? 'text-[#293230]' : 'text-[#8A1B1E]';

  return (
    <div ref={containerRef} className="relative">
      <label
        htmlFor={id}
        className="mb-1 flex items-center justify-between text-xs font-medium text-[#434846]"
      >
        <span className="flex items-center gap-1.5">
          <Icon className={`h-3 w-3 ${iconColor}`} />
          {label}
        </span>
        <span className="font-mono text-[10px] text-[#737876]">
          {value.lat.toFixed(2)}°N, {value.lng.toFixed(2)}°E
        </span>
      </label>

      <button
        id={id}
        type="button"
        aria-expanded={open}
        onClick={() => {
          setCustomLat(value.lat.toFixed(4));
          setCustomLng(value.lng.toFixed(4));
          setCustomLabel('');
          setCoordError(null);
          setOpen((prev) => !prev);
        }}
        className="flex w-full items-center justify-between gap-2 rounded-lg border border-[#C3C7C5] bg-[#F6F8F7] px-2.5 py-1.5 text-left text-xs font-medium text-[#161D1C] outline-none transition hover:bg-white focus:border-[#293230] focus:bg-white"
      >
        <span className="truncate">{value.label}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[#56615F] transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div className="mt-1.5 rounded-xl border border-[#C3C7C5] bg-white p-2 shadow-lg">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-2 h-3.5 w-3.5 text-[#737876]" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search city, expressway, airport…"
              className="w-full rounded-lg border border-[#DFE3E1] bg-[#F6F8F7] py-1.5 pl-7 pr-7 text-xs text-[#161D1C] outline-none focus:border-[#293230] focus:bg-white"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery('')}
                className="absolute right-2 text-[#737876] hover:text-[#161D1C]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="mt-2 max-h-48 space-y-1 overflow-y-auto pr-0.5">
            {localMatches.length > 0 && (
              <div>
                <div className="px-1.5 py-0.5 text-[10px] font-medium text-[#737876]">
                  {query.trim() ? 'Corridor hubs' : 'Quick hubs · Delhi NCR, UP, Haryana, Raj.'}
                </div>
                {localMatches.map((place) => {
                  const isCurrent =
                    place.label === value.label &&
                    Math.abs(place.lat - value.lat) < 0.001 &&
                    Math.abs(place.lng - value.lng) < 0.001;
                  return (
                    <button
                      key={`${place.label}-${place.lat}`}
                      type="button"
                      onClick={() => selectPoint({ label: place.label, lat: place.lat, lng: place.lng })}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition ${
                        isCurrent
                          ? 'bg-[#293230] text-white'
                          : 'text-[#161D1C] hover:bg-[#EFF1EF]'
                      }`}
                    >
                      <span className="truncate font-medium">{place.label}</span>
                      <span
                        className={`shrink-0 text-[10px] ${
                          isCurrent ? 'text-[#DBE5E1]' : 'text-[#737876]'
                        }`}
                      >
                        {place.region}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {query.trim().length >= 3 && (
              <div className="border-t border-[#DFE3E1] pt-1.5">
                <div className="flex items-center justify-between px-1.5 py-0.5 text-[10px] font-medium text-[#737876]">
                  <span className="flex items-center gap-1">
                    <Globe className="h-3 w-3" />
                    OpenStreetMap search
                  </span>
                  {searchingRemote && <span>Searching…</span>}
                </div>

                {!searchingRemote && remoteError && (
                  <p className="px-2 py-1 text-[11px] text-[#8A1B1E]">{remoteError}</p>
                )}

                {!searchingRemote && !remoteError && remoteHits.length === 0 && (
                  <p className="px-2 py-1 text-[11px] text-[#737876]">
                    No places found in live corridor ({CORRIDOR_BOUNDS.latMin}–{CORRIDOR_BOUNDS.latMax}
                    °N, {CORRIDOR_BOUNDS.lngMin}–{CORRIDOR_BOUNDS.lngMax}°E).
                  </p>
                )}

                {remoteHits.map((hit) => (
                  <button
                    key={`${hit.label}-${hit.lat}-${hit.lng}`}
                    type="button"
                    onClick={() => selectPoint(hit)}
                    className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-[#161D1C] transition hover:bg-[#DCEEE5]/60"
                  >
                    <span className="truncate">{hit.label}</span>
                    <span className="shrink-0 font-mono text-[10px] text-[#56615F]">
                      {hit.lat.toFixed(2)},{hit.lng.toFixed(2)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="mt-1.5 border-t border-[#DFE3E1] pt-1.5">
            <button
              type="button"
              onClick={() => {
                setShowCustomCoords((s) => !s);
                setCoordError(null);
              }}
              className="w-full rounded-md px-1.5 py-1 text-left text-[11px] font-medium text-[#56615F] hover:bg-[#F6F8F7] hover:text-[#161D1C]"
            >
              {showCustomCoords ? 'Hide custom coordinates' : '+ Enter custom lat / lng'}
            </button>

            {showCustomCoords && (
              <div className="mt-1.5 space-y-1.5 rounded-lg bg-[#F6F8F7] p-2">
                <input
                  type="text"
                  value={customLabel}
                  onChange={(e) => setCustomLabel(e.target.value)}
                  placeholder="Optional place label"
                  className="w-full rounded border border-[#C3C7C5] bg-white px-2 py-1 text-[11px] text-[#161D1C] outline-none focus:border-[#293230]"
                />
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="number"
                    step="0.0001"
                    value={customLat}
                    onChange={(e) => setCustomLat(e.target.value)}
                    placeholder="Lat (26.5–29.5)"
                    className="w-full rounded border border-[#C3C7C5] bg-white px-2 py-1 font-mono text-[11px] text-[#161D1C] outline-none focus:border-[#293230]"
                  />
                  <input
                    type="number"
                    step="0.0001"
                    value={customLng}
                    onChange={(e) => setCustomLng(e.target.value)}
                    placeholder="Lng (76.0–79.0)"
                    className="w-full rounded border border-[#C3C7C5] bg-white px-2 py-1 font-mono text-[11px] text-[#161D1C] outline-none focus:border-[#293230]"
                  />
                </div>
                {coordError && <p className="text-[11px] text-[#8A1B1E]">{coordError}</p>}
                <button
                  type="button"
                  onClick={applyCustomCoords}
                  className="w-full rounded bg-[#293230] px-2 py-1 text-[11px] font-medium text-white hover:bg-[#3F4946]"
                >
                  Use coordinates
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
