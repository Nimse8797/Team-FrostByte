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
      tone: 'text-[#1E4D3B]',
    },
    {
      label: 'Recall',
      value: `${Math.round(metrics.recall * 100)}%`,
      detail: 'Of observed low-visibility cases, how many did the system flag?',
      tone: 'text-[#1E4D3B]',
    },
    {
      label: 'False-alarm rate',
      value: `${Math.round(metrics.falseAlarmRate * 100)}%`,
      detail: 'How often system warned when comparison observation did not show the event',
      tone: 'text-[#854D0E]',
    },
    {
      label: 'Miss rate',
      value: `${Math.round(metrics.missRate * 100)}%`,
      detail: 'How often system failed to warn about an observed low-visibility event',
      tone: 'text-[#8A1B1E]',
    },
    {
      label: 'Sample coverage',
      value: `${metrics.coveragePct}%`,
      detail: `${report.usablePairedSamples} of ${report.totalPlannedSamples} planned samples usable`,
      tone: 'text-[#161D1C]',
    },
  ];

  return (
    <div className="space-y-6 animate-zoom-in">
      <div className="rounded-xl border border-[#C3C7C5] bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#DCEEE5] text-[#1E4D3B]">
              <FileCheck2 className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-lg font-semibold text-[#161D1C]">
                Forecast vs. airport METAR validation
              </h1>
              <p className="text-xs text-[#56615F]">
                {report.corridor} · {report.samplePeriod}
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-[#DFE3E1] bg-[#F6F8F7] px-3 py-1.5 text-xs">
            <span className="text-[#56615F]">Event threshold:</span>{' '}
            <strong className="font-mono text-[#161D1C]">
              Visibility &lt; {report.lowVisibilityThresholdM} m
            </strong>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {metricCards.map((mc) => (
            <div
              key={mc.label}
              className="rounded-lg border border-[#DFE3E1] bg-[#F6F8F7] p-3.5"
            >
              <span className="block text-xs font-medium text-[#434846]">{mc.label}</span>
              <span className={`mt-1 block font-mono text-2xl font-bold ${mc.tone}`}>
                {mc.value}
              </span>
              <p className="mt-1 text-[11px] leading-snug text-[#56615F]">{mc.detail}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="rounded-xl border border-[#C3C7C5] bg-white p-5 lg:col-span-7">
          <h2 className="font-display text-base font-semibold text-[#161D1C]">
            Hourly forecast visibility vs. nearby METAR observations
          </h2>
          <p className="mt-0.5 text-xs text-[#56615F]">
            24 Dec 2025 trace comparing Open-Meteo gridded forecast against VIDP airport METAR observations
          </p>

          <div className="mt-4 h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={report.hourlyTrace}
                margin={{ top: 10, right: 16, left: -6, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E6E4" />
                <XAxis
                  dataKey="hourLabel"
                  tick={{ fill: '#434846', fontSize: 11, fontFamily: 'Space Mono' }}
                />
                <YAxis tick={{ fill: '#56615F', fontSize: 11 }} unit="m" />
                <Tooltip
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #C3C7C5',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                <ReferenceLine
                  y={report.lowVisibilityThresholdM}
                  stroke="#8A1B1E"
                  strokeDasharray="5 5"
                  label={{
                    value: `Low-Vis Event (<${report.lowVisibilityThresholdM}m)`,
                    position: 'insideTopRight',
                    fill: '#8A1B1E',
                    fontSize: 10,
                    fontWeight: 600,
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="forecastVisibilityM"
                  name="Open-Meteo Forecast (m)"
                  stroke="#293230"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
                <Line
                  type="monotone"
                  dataKey="metarObservedM"
                  name="Airport METAR Observed (m)"
                  stroke="#1E4D3B"
                  strokeWidth={2.5}
                  strokeDasharray="4 4"
                  dot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-[#C3C7C5] bg-white p-5 lg:col-span-5">
          <div className="flex items-center gap-2">
            <Plane className="h-4 w-4 text-[#293230]" />
            <h2 className="font-display text-base font-semibold text-[#161D1C]">
              Airport METAR reference breakdown
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-[#56615F]">
            Reporting stations compared against nearest corridor sample points
          </p>

          <div className="mt-3 space-y-3">
            {report.stations.map((st) => (
              <div
                key={st.icao}
                className="rounded-lg border border-[#DFE3E1] bg-[#F6F8F7] p-3.5"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-mono text-xs font-bold text-[#293230]">{st.icao}</span>
                    <h3 className="font-display text-sm font-semibold text-[#161D1C]">
                      {st.stationName}
                    </h3>
                  </div>
                  <span className="rounded-full border border-[#C3C7C5] bg-white px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#434846]">
                    {st.samplesCompared} pairs
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#56615F]">
                  {st.corridorAnchor} · Avg distance{' '}
                  <strong className="font-medium text-[#161D1C]">{st.avgDistanceToSampleKm} km</strong>{' '}
                  · Offset <strong className="font-medium text-[#161D1C]">±{st.observationOffsetMin} min</strong>
                </p>
                <div className="mt-3 grid grid-cols-4 gap-1.5 text-center text-[11px]">
                  <div className="rounded-md bg-[#DCEEE5] py-1.5 text-[#0E291F]">
                    <div className="font-mono font-bold">{st.hits}</div>
                    <div>Hits</div>
                  </div>
                  <div className="rounded-md bg-[#FFDAD7] py-1.5 text-[#410004]">
                    <div className="font-mono font-bold">{st.misses}</div>
                    <div>Misses</div>
                  </div>
                  <div className="rounded-md bg-[#F7E7CE] py-1.5 text-[#3B2004]">
                    <div className="font-mono font-bold">{st.falseAlarms}</div>
                    <div>False alm</div>
                  </div>
                  <div className="rounded-md bg-[#E9ECEB] py-1.5 text-[#434846]">
                    <div className="font-mono font-bold">{st.correctNegatives}</div>
                    <div>Clear OK</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-[#E6CEA8] bg-[#F7E7CE]/70 p-5">
        <div className="flex items-center gap-2 text-[#3B2004]">
          <AlertTriangle className="h-5 w-5 shrink-0 text-[#854D0E]" />
          <h2 className="font-display text-sm font-semibold">
            Validation limitations &amp; methodology honesty
          </h2>
        </div>
        <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-[#3B2004]">
          {report.limitations.map((lim, i) => (
            <li key={i} className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#854D0E]" />
              <span>{lim}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};
