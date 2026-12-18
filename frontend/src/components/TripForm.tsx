import React, { useEffect, useState } from 'react';
import {
  CalendarClock,
  Car,
  ChevronDown,
  ChevronUp,
  MapPin,
  Navigation,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import type { PlanRequest, TravelMode } from '../types/fogwindow';
import { CORRIDOR_LOCATIONS } from '../mocks/corridorData';
import { getIstDateString } from '../mocks/mockGenerator';

interface TripFormProps {
  request: PlanRequest;
  loading: boolean;
  activeScenarioPreset: 'optimal_later' | 'severe_postpone' | 'partial_coverage';
  onSubmit: (nextRequest: PlanRequest, preset?: 'optimal_later' | 'severe_postpone' | 'partial_coverage') => void;
  onSelectScenarioPreset: (preset: 'optimal_later' | 'severe_postpone' | 'partial_coverage') => void;
}

const TRAVEL_MODES: { id: TravelMode; label: string }[] = [
  { id: 'cab', label: 'Cab' },
  { id: 'car', label: 'Family Car' },
  { id: 'suv', label: 'SUV' },
  { id: 'bus', label: 'Bus' },
];

export const TripForm: React.FC<TripFormProps> = ({
  request,
  loading,
  activeScenarioPreset,
  onSubmit,
  onSelectScenarioPreset,
}) => {
  const [originIdx, setOriginIdx] = useState(0);
  const [destIdx, setDestIdx] = useState(0);
  const [mode, setMode] = useState<TravelMode>(request.mode);

  const initialDate = request.departureWindow.startIso.slice(0, 10) || getIstDateString(1);
  const initialStart = request.departureWindow.startIso.slice(11, 16) || '05:00';
  const initialEnd = request.departureWindow.endIso.slice(11, 16) || '08:00';

  const [tripDate, setTripDate] = useState(initialDate);
  const [startTime, setStartTime] = useState(initialStart);
  const [endTime, setEndTime] = useState(initialEnd);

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

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextRequest: PlanRequest = {
      origin: CORRIDOR_LOCATIONS.origins[originIdx] ?? request.origin,
      destination: CORRIDOR_LOCATIONS.destinations[destIdx] ?? request.destination,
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
    <form
      onSubmit={handleFormSubmit}
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
    >
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800">
            Trip Parameters
          </h2>
          <p className="text-xs text-slate-500">Primary corridor: Delhi – Agra</p>
        </div>
        <span className="rounded-md bg-slate-100 px-2 py-1 font-mono text-[11px] font-medium text-slate-600">
          IST (+05:30)
        </span>
      </div>

      {/* Origin & Destination */}
      <div className="space-y-3">
        <div>
          <label
            htmlFor="origin-select"
            className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700"
          >
            <MapPin className="h-3.5 w-3.5 text-teal-600" />
            Origin
          </label>
          <select
            id="origin-select"
            value={originIdx}
            onChange={(e) => setOriginIdx(Number(e.target.value))}
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-medium text-slate-800 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-2 focus:ring-teal-500/20"
          >
            {CORRIDOR_LOCATIONS.origins.map((loc, idx) => (
              <option key={loc.label} value={idx}>
                {loc.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="dest-select"
            className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700"
          >
            <Navigation className="h-3.5 w-3.5 text-rose-600" />
            Destination
          </label>
          <select
            id="dest-select"
            value={destIdx}
            onChange={(e) => setDestIdx(Number(e.target.value))}
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-medium text-slate-800 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-2 focus:ring-teal-500/20"
          >
            {CORRIDOR_LOCATIONS.destinations.map((loc, idx) => (
              <option key={loc.label} value={idx}>
                {loc.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Travel Mode */}
      <div className="mt-4">
        <span className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
          <Car className="h-3.5 w-3.5 text-slate-500" />
          Travel Mode
        </span>
        <div className="grid grid-cols-4 gap-1.5">
          {TRAVEL_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={`rounded-lg border px-2 py-1.5 text-xs font-semibold transition ${
                mode === m.id
                  ? 'border-teal-600 bg-teal-50 text-teal-800 shadow-sm'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Departure Window */}
      <div className="mt-4 space-y-2.5">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
          <CalendarClock className="h-3.5 w-3.5 text-slate-500" />
          Departure Window
        </span>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="trip-date" className="block text-[11px] font-medium text-slate-500">
              Date
            </label>
            <input
              id="trip-date"
              type="date"
              min={minDate}
              max={maxDate}
              value={tripDate}
              onChange={(e) => setTripDate(e.target.value)}
              className="mt-0.5 w-full rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 font-mono text-xs text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            />
          </div>
          <div>
            <label htmlFor="step-min" className="block text-[11px] font-medium text-slate-500">
              Interval
            </label>
            <select
              id="step-min"
              value={stepMinutes}
              onChange={(e) => setStepMinutes(Number(e.target.value))}
              className="mt-0.5 w-full rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 text-xs font-medium text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            >
              <option value={30}>Every 30 min</option>
              <option value={60}>Every 60 min</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="start-time" className="block text-[11px] font-medium text-slate-500">
              Earliest (IST)
            </label>
            <input
              id="start-time"
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="mt-0.5 w-full rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 font-mono text-xs text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            />
          </div>
          <div>
            <label htmlFor="end-time" className="block text-[11px] font-medium text-slate-500">
              Latest (IST)
            </label>
            <input
              id="end-time"
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="mt-0.5 w-full rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 font-mono text-xs text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            />
          </div>
        </div>
      </div>

      {/* Quick Scenario Presets for Mock / Demo Testing */}
      <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/80 p-3">
        <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600">
          <Sparkles className="h-3.5 w-3.5 text-teal-600" />
          Condition Profile (Demo)
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {[
            { id: 'optimal_later' as const, label: 'Clearing Fog' },
            { id: 'severe_postpone' as const, label: 'Dense (Postpone)' },
            { id: 'partial_coverage' as const, label: 'Sparse Data' },
          ].map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onSelectScenarioPreset(preset.id)}
              className={`rounded-lg px-2 py-1.5 text-[11px] font-semibold transition ${
                activeScenarioPreset === preset.id
                  ? 'bg-slate-800 text-white shadow-sm'
                  : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Collapsible Threshold & Classifier Preferences */}
      <div className="mt-3">
        <button
          type="button"
          onClick={() => setShowAdvanced((prev) => !prev)}
          className="flex w-full items-center justify-between rounded-lg px-1 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
        >
          <span className="flex items-center gap-1.5">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Thresholds &amp; Assumptions
          </span>
          {showAdvanced ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>

        {showAdvanced && (
          <div className="mt-2 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
            <div>
              <div className="flex justify-between font-medium text-slate-700">
                <span>Postpone threshold (fog min)</span>
                <span className="font-mono font-bold text-teal-700">{maxExposureMinutes} min</span>
              </div>
              <input
                type="range"
                min={15}
                max={120}
                step={5}
                value={maxExposureMinutes}
                onChange={(e) => setMaxExposureMinutes(Number(e.target.value))}
                className="mt-1 w-full accent-teal-600"
              />
            </div>

            <div>
              <div className="flex justify-between font-medium text-slate-700">
                <span>Min weather coverage</span>
                <span className="font-mono font-bold text-teal-700">{minCoveragePct}%</span>
              </div>
              <input
                type="range"
                min={50}
                max={95}
                step={5}
                value={minCoveragePct}
                onChange={(e) => setMinCoveragePct(Number(e.target.value))}
                className="mt-1 w-full accent-teal-600"
              />
            </div>

            <div>
              <div className="flex justify-between font-medium text-slate-700">
                <span>Slowdown factor α (assumed)</span>
                <span className="font-mono font-bold text-teal-700">{alphaSlowdown.toFixed(1)}</span>
              </div>
              <input
                type="range"
                min={0.1}
                max={0.8}
                step={0.1}
                value={alphaSlowdown}
                onChange={(e) => setAlphaSlowdown(Number(e.target.value))}
                className="mt-1 w-full accent-teal-600"
              />
            </div>

            <label className="flex cursor-pointer items-center justify-between gap-2 pt-1">
              <span className="font-medium text-slate-700">Include minor-road penalty</span>
              <input
                type="checkbox"
                checked={includeMinorRoadPenalty}
                onChange={(e) => setIncludeMinorRoadPenalty(e.target.checked)}
                className="h-4 w-4 rounded accent-teal-600"
              />
            </label>
          </div>
        )}
      </div>

      <button
        type="submit"
        disabled={loading}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? (
          <>
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
            Evaluating Segments…
          </>
        ) : (
          'Compare Departure Windows'
        )}
      </button>
    </form>
  );
};
