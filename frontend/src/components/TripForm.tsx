import React, { useEffect, useState } from 'react';
import {
  ArrowUpDown,
  CalendarClock,
  Car,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
} from 'lucide-react';
import type { DataSourceMode, GeoPoint, PlanRequest, TravelMode } from '../types/fogwindow';
import { getIstDateString } from '../mocks/mockGenerator';
import { LocationPicker } from './LocationPicker';

interface TripFormProps {
  request: PlanRequest;
  loading: boolean;
  dataMode: DataSourceMode;
  activeScenarioPreset: 'optimal_later' | 'severe_postpone' | 'partial_coverage';
  onSubmit: (
    nextRequest: PlanRequest,
    preset?: 'optimal_later' | 'severe_postpone' | 'partial_coverage'
  ) => void;
  onSelectScenarioPreset: (preset: 'optimal_later' | 'severe_postpone' | 'partial_coverage') => void;
}

const TRAVEL_MODES: { id: TravelMode; label: string }[] = [
  { id: 'cab', label: 'Cab' },
  { id: 'car', label: 'Car' },
  { id: 'suv', label: 'SUV' },
  { id: 'bus', label: 'Bus' },
];

export const TripForm: React.FC<TripFormProps> = ({
  request,
  loading,
  dataMode,
  activeScenarioPreset,
  onSubmit,
  onSelectScenarioPreset,
}) => {
  const [origin, setOrigin] = useState<GeoPoint>(request.origin);
  const [destination, setDestination] = useState<GeoPoint>(request.destination);
  const [mode, setMode] = useState<TravelMode>(request.mode);

  const initialDate = request.departureWindow.startIso.slice(0, 10) || getIstDateString(1);
  const initialStart = request.departureWindow.startIso.slice(11, 16) || '05:00';
  const initialEnd = request.departureWindow.endIso.slice(11, 16) || '08:00';

  const [tripDate, setTripDate] = useState(initialDate);
  const [startTime, setStartTime] = useState(initialStart);
  const [endTime, setEndTime] = useState(initialEnd);

  useEffect(() => {
    setOrigin(request.origin);
    setDestination(request.destination);
  }, [request.origin, request.destination]);

  useEffect(() => {
    setTripDate(request.departureWindow.startIso.slice(0, 10) || getIstDateString(1));
    setStartTime(request.departureWindow.startIso.slice(11, 16) || '05:00');
    setEndTime(request.departureWindow.endIso.slice(11, 16) || '08:00');
  }, [request.departureWindow.startIso, request.departureWindow.endIso]);

  const minDate = getIstDateString(0);
  const maxDate = getIstDateString(6);
  const [stepMinutes, setStepMinutes] = useState<number>(request.departureWindow.stepMinutes);

  const [showAdvanced, setShowAdvanced] = useState(false);
  const [maxExposureMinutes, setMaxExposureMinutes] = useState(
    request.preferences.maxExposureMinutes
  );
  const [minCoveragePct, setMinCoveragePct] = useState(request.preferences.minCoveragePct);
  const [alphaSlowdown, setAlphaSlowdown] = useState(request.preferences.alphaSlowdown);
  const [includeMinorRoadPenalty, setIncludeMinorRoadPenalty] = useState(
    request.preferences.includeMinorRoadPenalty
  );

  const sameLocation =
    Math.abs(origin.lat - destination.lat) < 0.002 &&
    Math.abs(origin.lng - destination.lng) < 0.002;

  const handleSwapLocations = () => {
    setOrigin(destination);
    setDestination(origin);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (sameLocation) return;
    const nextRequest: PlanRequest = {
      origin,
      destination,
      departureWindow: {
        startIso: `${tripDate}T${startTime}:00+05:30`,
        endIso: `${tripDate}T${endTime}:00+05:30`,
        stepMinutes,
      },
      mode,
      preferences: {
        maxExposureMinutes,
        minCoveragePct,
        alphaSlowdown,
        includeMinorRoadPenalty,
      },
    };
    onSubmit(nextRequest, activeScenarioPreset);
  };

  return (
    <form onSubmit={handleFormSubmit} className="space-y-3">
      <div className="flex items-center justify-between px-1">
        <span className="text-xs font-medium text-[#56615F]">Corridor &amp; window</span>
        <span className="font-mono text-[11px] text-[#737876]">IST</span>
      </div>

      {/* Origin & Destination */}
      <div className="space-y-2 rounded-xl border border-[#DFE3E1] bg-white p-3">
        <LocationPicker
          id="origin-select"
          label="Origin"
          variant="origin"
          value={origin}
          onChange={setOrigin}
        />

        <div className="flex items-center justify-end">
          <button
            type="button"
            onClick={handleSwapLocations}
            title="Swap origin and destination"
            className="inline-flex items-center gap-1 rounded-md border border-[#DFE3E1] bg-[#F6F8F7] px-2 py-0.5 text-[10px] font-medium text-[#56615F] transition hover:bg-[#E9ECEB] hover:text-[#161D1C]"
          >
            <ArrowUpDown className="h-3 w-3" />
            Swap
          </button>
        </div>

        <LocationPicker
          id="dest-select"
          label="Destination"
          variant="destination"
          value={destination}
          onChange={setDestination}
        />

        {sameLocation && (
          <p className="text-[11px] text-[#8A1B1E]">
            Origin and destination must be different locations.
          </p>
        )}
      </div>

      {/* Vehicle Mode */}
      <div>
        <span className="mb-1.5 flex items-center gap-1.5 px-1 text-xs font-medium text-[#56615F]">
          <Car className="h-3 w-3" />
          Vehicle
        </span>
        <div className="grid grid-cols-4 gap-1">
          {TRAVEL_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={`rounded-lg border px-1.5 py-1.5 text-xs font-medium transition ${
                mode === m.id
                  ? 'border-[#293230] bg-[#293230] text-white'
                  : 'border-[#C3C7C5] bg-white text-[#434846] hover:bg-[#E9ECEB]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Departure Window */}
      <div className="space-y-2.5 rounded-xl border border-[#DFE3E1] bg-white p-3">
        <span className="flex items-center gap-1.5 text-xs font-medium text-[#434846]">
          <CalendarClock className="h-3 w-3 text-[#293230]" />
          Departure window
        </span>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="trip-date" className="block text-[11px] text-[#737876]">
              Date
            </label>
            <input
              id="trip-date"
              type="date"
              min={minDate}
              max={maxDate}
              value={tripDate}
              onChange={(e) => setTripDate(e.target.value)}
              className="mt-0.5 w-full rounded-lg border border-[#C3C7C5] bg-[#F6F8F7] px-2 py-1 font-mono text-[11px] text-[#161D1C] outline-none focus:border-[#293230] focus:bg-white"
            />
          </div>
          <div>
            <label htmlFor="step-min" className="block text-[11px] text-[#737876]">
              Interval
            </label>
            <select
              id="step-min"
              value={stepMinutes}
              onChange={(e) => setStepMinutes(Number(e.target.value))}
              className="mt-0.5 w-full rounded-lg border border-[#C3C7C5] bg-[#F6F8F7] px-2 py-1 text-[11px] font-medium text-[#161D1C] outline-none focus:border-[#293230] focus:bg-white"
            >
              <option value={30}>30 min</option>
              <option value={60}>60 min</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="start-time" className="block text-[11px] text-[#737876]">
              Earliest
            </label>
            <input
              id="start-time"
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="mt-0.5 w-full rounded-lg border border-[#C3C7C5] bg-[#F6F8F7] px-2 py-1 font-mono text-[11px] text-[#161D1C] outline-none focus:border-[#293230] focus:bg-white"
            />
          </div>
          <div>
            <label htmlFor="end-time" className="block text-[11px] text-[#737876]">
              Latest
            </label>
            <input
              id="end-time"
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="mt-0.5 w-full rounded-lg border border-[#C3C7C5] bg-[#F6F8F7] px-2 py-1 font-mono text-[11px] text-[#161D1C] outline-none focus:border-[#293230] focus:bg-white"
            />
          </div>
        </div>
      </div>

      {/* Mock Scenario Profile (hidden in Live mode) */}
      {dataMode === 'mock' && (
        <div className="rounded-xl border border-[#DFE3E1] bg-white p-2.5">
          <span className="mb-1.5 block text-[11px] font-medium text-[#56615F]">
            Demo weather profile
          </span>
          <div className="grid grid-cols-3 gap-1">
            {[
              { id: 'optimal_later' as const, label: 'Clearing' },
              { id: 'severe_postpone' as const, label: 'Postpone' },
              { id: 'partial_coverage' as const, label: 'Sparse' },
            ].map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectScenarioPreset(preset.id)}
                className={`rounded-lg px-1.5 py-1 text-[11px] font-medium transition ${
                  activeScenarioPreset === preset.id
                    ? 'bg-[#293230] text-white'
                    : 'bg-[#F6F8F7] text-[#434846] ring-1 ring-[#C3C7C5]/70 hover:bg-[#E9ECEB]'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Collapsible Thresholds */}
      <div>
        <button
          type="button"
          onClick={() => setShowAdvanced((prev) => !prev)}
          className="flex w-full items-center justify-between rounded-lg px-1 py-1 text-xs font-medium text-[#56615F] hover:text-[#161D1C]"
        >
          <span className="flex items-center gap-1.5">
            <SlidersHorizontal className="h-3 w-3" />
            Thresholds &amp; assumptions
          </span>
          {showAdvanced ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>

        {showAdvanced && (
          <div className="mt-1.5 space-y-2.5 rounded-xl border border-[#DFE3E1] bg-white p-3 text-xs">
            <div>
              <div className="flex justify-between text-[#434846]">
                <span>Postpone threshold</span>
                <span className="font-mono font-medium text-[#161D1C]">{maxExposureMinutes} min</span>
              </div>
              <input
                type="range"
                min={15}
                max={120}
                step={5}
                value={maxExposureMinutes}
                onChange={(e) => setMaxExposureMinutes(Number(e.target.value))}
                className="mt-1 w-full accent-[#293230]"
              />
            </div>

            <div>
              <div className="flex justify-between text-[#434846]">
                <span>Min weather coverage</span>
                <span className="font-mono font-medium text-[#161D1C]">{minCoveragePct}%</span>
              </div>
              <input
                type="range"
                min={50}
                max={95}
                step={5}
                value={minCoveragePct}
                onChange={(e) => setMinCoveragePct(Number(e.target.value))}
                className="mt-1 w-full accent-[#293230]"
              />
            </div>

            <div>
              <div className="flex justify-between text-[#434846]">
                <span>Slowdown α (assumed)</span>
                <span className="font-mono font-medium text-[#161D1C]">{alphaSlowdown.toFixed(1)}</span>
              </div>
              <input
                type="range"
                min={0.1}
                max={0.8}
                step={0.1}
                value={alphaSlowdown}
                onChange={(e) => setAlphaSlowdown(Number(e.target.value))}
                className="mt-1 w-full accent-[#293230]"
              />
            </div>

            <label className="flex cursor-pointer items-center justify-between gap-2 pt-0.5">
              <span className="text-[#434846]">Minor-road penalty (assumed)</span>
              <input
                type="checkbox"
                checked={includeMinorRoadPenalty}
                onChange={(e) => setIncludeMinorRoadPenalty(e.target.checked)}
                className="h-3.5 w-3.5 rounded accent-[#293230]"
              />
            </label>
          </div>
        )}
      </div>

      <button
        type="submit"
        disabled={loading || sameLocation}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#293230] px-3 py-2 text-xs font-medium text-white transition hover:bg-[#3F4946] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? (
          <>
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
            Evaluating…
          </>
        ) : (
          'Compare departure windows'
        )}
      </button>
    </form>
  );
};
