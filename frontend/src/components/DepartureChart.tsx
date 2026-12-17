import React, { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Clock3 } from 'lucide-react';
import type { DepartureResult } from '../types/fogwindow';
import { formatIstTime } from '../utils/fogClassifier';

interface DepartureChartProps {
  results: DepartureResult[];
  selectedDeparture: string;
  maxExposureThresholdMin: number;
  recommendedDeparture: string | null;
  onSelectDeparture: (departure: string) => void;
}

const ROUTE_COLORS = ['#0F766E', '#D97706', '#4F46E5'];

export const DepartureChart: React.FC<DepartureChartProps> = ({
  results,
  selectedDeparture,
  maxExposureThresholdMin,
  recommendedDeparture,
  onSelectDeparture,
}) => {
  const [metric, setMetric] = useState<'fogMinutes' | 'fogAvoidanceScore'>('fogMinutes');

  if (!results.length) return null;

  // Collect stable route metadata from first departure
  const routeDefs = results[0].routes.map((r, idx) => ({
    routeId: r.routeId,
    routeName: r.routeName,
    shortName: r.routeId === 'r1' ? 'Yamuna Exp' : r.routeId === 'r2' ? 'NH-19' : 'EPE + Yamuna',
    color: ROUTE_COLORS[idx % ROUTE_COLORS.length],
  }));

  const chartData = results.map((res) => {
    const row: Record<string, string | number> = {
      departure: res.departure,
      label: formatIstTime(res.departure).replace(' IST', ''),
    };
    res.routes.forEach((r) => {
      row[r.routeId] = metric === 'fogMinutes' ? r.fogMinutes : r.fogAvoidanceScore;
    });
    return row;
  });

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Clock3 className="h-4 w-4 text-teal-600" />
            <h3 className="text-sm font-bold text-slate-900">
              Departure-Window Comparison
            </h3>
          </div>
          <p className="text-xs text-slate-500">
            Click a departure slot below to inspect its route alternatives and segment fog map
          </p>
        </div>

        {/* Metric Toggle */}
        <div className="inline-flex rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setMetric('fogMinutes')}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
              metric === 'fogMinutes'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Fog Exposure (min)
          </button>
          <button
            type="button"
            onClick={() => setMetric('fogAvoidanceScore')}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
              metric === 'fogAvoidanceScore'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Fog Avoidance Score
          </button>
        </div>
      </div>

      {/* Interactive Departure Time Selector Pills */}
      <div className="mb-4 flex flex-wrap gap-1.5">
        {results.map((res) => {
          const isSelected = res.departure === selectedDeparture;
          const isRecommended = res.departure === recommendedDeparture;
          const bestFog = Math.min(...res.routes.map((r) => r.fogMinutes));
          const exceedsThreshold = bestFog > maxExposureThresholdMin;

          return (
            <button
              key={res.departure}
              type="button"
              onClick={() => onSelectDeparture(res.departure)}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                isSelected
                  ? 'border-teal-700 bg-teal-700 text-white shadow-sm'
                  : isRecommended
                  ? 'border-teal-300 bg-teal-50 text-teal-900 hover:bg-teal-100'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <span className="font-mono">{formatIstTime(res.departure).replace(' IST', '')}</span>
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] ${
                  isSelected
                    ? 'bg-white/20 text-white'
                    : exceedsThreshold
                    ? 'bg-rose-100 text-rose-800'
                    : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {bestFog}m
              </span>
              {isRecommended && (
                <span
                  className={`text-[10px] font-bold uppercase ${
                    isSelected ? 'text-teal-100' : 'text-teal-700'
                  }`}
                >
                  ★ Best
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Recharts Bar Comparison */}
      <div className="h-[230px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fill: '#475569', fontSize: 11, fontFamily: 'JetBrains Mono' }}
              axisLine={{ stroke: '#CBD5E1' }}
              tickLine={false}
            />
            <YAxis
              tick={{ fill: '#64748B', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              domain={metric === 'fogAvoidanceScore' ? [0, 100] : [0, 'auto']}
              unit={metric === 'fogMinutes' ? 'm' : ''}
            />
            <Tooltip
              cursor={{ fill: '#F1F5F9' }}
              contentStyle={{
                borderRadius: '12px',
                border: '1px solid #E2E8F0',
                fontSize: '12px',
                boxShadow: '0 10px 15px -3px rgba(15, 23, 42, 0.1)',
              }}
              formatter={(value: number, name: string) => [
                metric === 'fogMinutes' ? `${value} fog min` : `${value} / 100`,
                name,
              ]}
              labelFormatter={(label) => `Departure ${label} IST`}
            />
            <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
            {metric === 'fogMinutes' && (
              <ReferenceLine
                y={maxExposureThresholdMin}
                stroke="#E11D48"
                strokeDasharray="5 5"
                strokeWidth={1.5}
                label={{
                  value: `Threshold (${maxExposureThresholdMin}m)`,
                  position: 'insideTopRight',
                  fill: '#BE123C',
                  fontSize: 10,
                  fontWeight: 600,
                }}
              />
            )}
            {routeDefs.map((rd) => (
              <Bar
                key={rd.routeId}
                dataKey={rd.routeId}
                name={rd.shortName}
                fill={rd.color}
                radius={[6, 6, 0, 0]}
                maxBarSize={26}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
