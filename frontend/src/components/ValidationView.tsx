import React from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, CheckCircle2, FileCheck2, Plane } from 'lucide-react';
import type { ValidationReport } from '../types/fogwindow';

interface ValidationViewProps {
  report: ValidationReport;
}

export const ValidationView: React.FC<ValidationViewProps> = ({ report }) => {
  const { metrics } = report;

  const metricCards = [
    {
      label: 'Precision',
      value: `${Math.round(metrics.precision * 100)}%`,
      detail: 'Of predicted low-visibility cases, how many were observed?',
      tone: 'text-teal-700',
    },
    {
      label: 'Recall',
      value: `${Math.round(metrics.recall * 100)}%`,
      detail: 'Of observed low-visibility cases, how many did the system flag?',
      tone: 'text-teal-700',
    },
    {
      label: 'False-Alarm Rate',
      value: `${Math.round(metrics.falseAlarmRate * 100)}%`,
      detail: 'How often system warned when comparison observation did not show the event',
      tone: 'text-amber-700',
    },
    {
      label: 'Miss Rate',
      value: `${Math.round(metrics.missRate * 100)}%`,
      detail: 'How often system failed to warn about an observed low-visibility event',
      tone: 'text-rose-700',
    },
    {
      label: 'Sample Coverage',
      value: `${metrics.coveragePct}%`,
      detail: `${report.usablePairedSamples} of ${report.totalPlannedSamples} planned samples had usable data`,
      tone: 'text-slate-900',
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header Summary */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <FileCheck2 className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900 sm:text-lg">
                Forecast vs. Airport METAR Validation
              </h1>
              <p className="text-xs text-slate-500">
                {report.corridor} · {report.samplePeriod}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs">
            <span className="text-slate-500">Event threshold:</span>{' '}
            <strong className="font-mono text-slate-900">
              Visibility &lt; {report.lowVisibilityThresholdM} m
            </strong>
          </div>
        </div>

        {/* Minimum Validation Table KPIs */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {metricCards.map((mc) => (
            <div
              key={mc.label}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
            >
              <span className="block text-xs font-semibold text-slate-600">{mc.label}</span>
              <span className={`mt-1 block font-mono text-2xl font-bold ${mc.tone}`}>
                {mc.value}
              </span>
              <p className="mt-1 text-[11px] leading-snug text-slate-500">{mc.detail}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Forecast vs METAR Hourly Trace Chart */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 lg:col-span-7">
          <h2 className="text-sm font-bold text-slate-900">
            Hourly Forecast Visibility vs. Nearby METAR Observations
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            24 Dec 2025 trace comparing Open-Meteo gridded forecast against VIDP airport METAR observations
          </p>

          <div className="mt-4 h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={report.hourlyTrace}
                margin={{ top: 10, right: 16, left: -6, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  dataKey="hourLabel"
                  tick={{ fill: '#475569', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                />
                <YAxis
                  tick={{ fill: '#64748B', fontSize: 11 }}
                  unit="m"
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                <ReferenceLine
                  y={report.lowVisibilityThresholdM}
                  stroke="#E11D48"
                  strokeDasharray="5 5"
                  label={{
                    value: `Low-Vis Event (<${report.lowVisibilityThresholdM}m)`,
                    position: 'insideTopRight',
                    fill: '#BE123C',
                    fontSize: 10,
                    fontWeight: 600,
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="forecastVisibilityM"
                  name="Open-Meteo Forecast (m)"
                  stroke="#0F766E"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
                <Line
                  type="monotone"
                  dataKey="metarObservedM"
                  name="Airport METAR Observed (m)"
                  stroke="#4F46E5"
                  strokeWidth={2.5}
                  strokeDasharray="4 4"
                  dot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Station-Level Distance & Confusion Counts */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 lg:col-span-5">
          <div className="flex items-center gap-2">
            <Plane className="h-4 w-4 text-sky-600" />
            <h2 className="text-sm font-bold text-slate-900">
              Airport METAR Reference Breakdown
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Reporting stations compared against nearest corridor sample points
          </p>

          <div className="mt-3 space-y-3">
            {report.stations.map((st) => (
              <div
                key={st.icao}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-mono text-xs font-bold text-sky-800">{st.icao}</span>
                    <h3 className="text-sm font-bold text-slate-900">{st.stationName}</h3>
                  </div>
                  <span className="rounded-lg bg-white px-2 py-1 font-mono text-[11px] font-semibold text-slate-700 ring-1 ring-slate-200">
                    {st.samplesCompared} pairs
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {st.corridorAnchor} · Avg distance{' '}
                  <strong>{st.avgDistanceToSampleKm} km</strong> · Time offset{' '}
                  <strong>±{st.observationOffsetMin} min</strong>
                </p>
                <div className="mt-2.5 grid grid-cols-4 gap-1.5 text-center text-[11px]">
                  <div className="rounded-lg bg-emerald-50 py-1.5 text-emerald-800">
                    <div className="font-mono font-bold">{st.hits}</div>
                    <div>Hits</div>
                  </div>
                  <div className="rounded-lg bg-rose-50 py-1.5 text-rose-800">
                    <div className="font-mono font-bold">{st.misses}</div>
                    <div>Misses</div>
                  </div>
                  <div className="rounded-lg bg-amber-50 py-1.5 text-amber-800">
                    <div className="font-mono font-bold">{st.falseAlarms}</div>
                    <div>False Alm</div>
                  </div>
                  <div className="rounded-lg bg-slate-100 py-1.5 text-slate-700">
                    <div className="font-mono font-bold">{st.correctNegatives}</div>
                    <div>Clear OK</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Explicit Limitations & Data Attribution */}
      <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 sm:p-5">
        <div className="flex items-center gap-2 text-amber-900">
          <AlertTriangle className="h-5 w-5 shrink-0 text-amber-700" />
          <h2 className="text-sm font-bold">
            Validation Limitations &amp; Methodology Honesty
          </h2>
        </div>
        <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-amber-950">
          {report.limitations.map((lim, i) => (
            <li key={i} className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
              <span>{lim}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};
