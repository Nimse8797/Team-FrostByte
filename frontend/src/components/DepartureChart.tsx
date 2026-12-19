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

const ROUTE_COLORS = ['#293230', '#56615F', '#854D0E'];

export const DepartureChart: React.FC<DepartureChartProps> = ({
  results,
  selectedDeparture,
  maxExposureThresholdMin,
  recommendedDeparture,
  onSelectDeparture,
}) => {
  const [metric, setMetric] = useState<'fogMinutes' | 'fogAvoidanceScore'>('fogMinutes');

  if (!results.length) return null;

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
    <div className="animate-zoom-in rounded-xl border border-[#C3C7C5] bg-white p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Clock3 className="h-4 w-4 text-[#293230]" />
            <h2 className="font-display text-base font-semibold text-[#161D1C]">
              Departure window comparison
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-[#56615F]">
            Lower exposure minutes indicate less predicted fog along the journey
          </p>
        </div>

        <div className="inline-flex rounded-lg bg-[#E9ECEB] p-1">
          <button
            type="button"
            onClick={() => setMetric('fogMinutes')}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
              metric === 'fogMinutes'
                ? 'bg-white text-[#161D1C]'
                : 'text-[#56615F] hover:text-[#161D1C]'
            }`}
          >
            Fog exposure (min)
          </button>
          <button
            type="button"
            onClick={() => setMetric('fogAvoidanceScore')}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
              metric === 'fogAvoidanceScore'
                ? 'bg-white text-[#161D1C]'
                : 'text-[#56615F] hover:text-[#161D1C]'
            }`}
          >
            Avoidance score
          </button>
        </div>
      </div>

      {/* Departure Time Pills */}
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
              className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition duration-100 ${
                isSelected
                  ? 'border-[#293230] bg-[#293230] text-white'
                  : isRecommended
                  ? 'border-[#B8D7C8] bg-[#DCEEE5] text-[#0E291F] hover:bg-[#CBE5D8]'
                  : 'border-[#C3C7C5] bg-[#F6F8F7] text-[#434846] hover:bg-[#E9ECEB]'
              }`}
            >
              <span className="font-mono">{formatIstTime(res.departure).replace(' IST', '')}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                  isSelected
                    ? 'bg-[#3F4946] text-[#DBE5E1]'
                    : exceedsThreshold
                    ? 'bg-[#FFDAD7] text-[#8A1B1E]'
                    : 'bg-[#DCEEE5] text-[#1E4D3B]'
                }`}
              >
                {bestFog}m
              </span>
              {isRecommended && (
                <span className={`text-[10px] ${isSelected ? 'text-[#DCEEE5]' : 'text-[#1E4D3B]'}`}>
                  Best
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
            <CartesianGrid strokeDasharray="3 3" stroke="#E2E6E4" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fill: '#434846', fontSize: 11, fontFamily: 'Space Mono' }}
              axisLine={{ stroke: '#C3C7C5' }}
              tickLine={false}
            />
            <YAxis
              tick={{ fill: '#56615F', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              domain={metric === 'fogAvoidanceScore' ? [0, 100] : [0, 'auto']}
              unit={metric === 'fogMinutes' ? 'm' : ''}
            />
            <Tooltip
              cursor={{ fill: '#F6F8F7' }}
              contentStyle={{
                borderRadius: '10px',
                border: '1px solid #C3C7C5',
                backgroundColor: '#FFFFFF',
                fontSize: '12px',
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
                stroke="#8A1B1E"
                strokeDasharray="5 5"
                strokeWidth={1.5}
                label={{
                  value: `Threshold (${maxExposureThresholdMin}m)`,
                  position: 'insideTopRight',
                  fill: '#8A1B1E',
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
                radius={[5, 5, 0, 0]}
                maxBarSize={26}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
