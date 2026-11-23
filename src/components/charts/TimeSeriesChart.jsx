import React from 'react';
import { Area, Brush, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useTheme } from '../../theme/ThemeContext.jsx';
import { fmt } from '../../lib/format.js';
import { ChartFrame, Legend, TooltipBox, axisNumber, useAxis } from './parts.jsx';

/**
 * Line (or line + area wash for a single series) over time.
 * rows: [{ key, label, [seriesName]: value }]   series: [{ name, color }]
 */
export default function TimeSeriesChart({ rows, series, unit = '', decimals = 1, yLabel, height = 300, onPointClick, brush = false, ariaLabel, countLabel }) {
  const { chrome } = useTheme();
  const axis = useAxis();
  const multi = series.length > 1;
  const values = rows.flatMap((r) => series.map((s) => r[s.name])).filter((v) => typeof v === 'number');
  const max = values.length ? Math.max(...values) : 0;
  const fmtAxis = axisNumber(max);

  const tooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    const row = payload[0].payload;
    return (
      <TooltipBox
        title={label}
        rows={series
          .filter((s) => typeof row[s.name] === 'number')
          .map((s) => ({ color: s.color, label: s.name === 'All' ? yLabel || 'Value' : s.name, value: `${fmt(row[s.name], decimals)}${unit ? ` ${unit}` : ''}` }))}
        footer={countLabel && row.count != null ? `${fmt(row.count)} ${countLabel}` : undefined}
      />
    );
  };

  return (
    <ChartFrame label={ariaLabel} height={height + (brush ? 36 : 0)}>
      <Legend items={series.map((s) => ({ ...s, key: s.name }))} line />
      <div className="min-h-0 flex-1">
        <ResponsiveContainer width="100%" height="100%">
        <ComposedChart
          data={rows}
          margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
          onClick={onPointClick ? (state) => state?.activePayload?.[0] && onPointClick(state.activePayload[0].payload) : undefined}
          style={onPointClick ? { cursor: 'pointer' } : undefined}
        >
          <CartesianGrid vertical={false} {...axis.grid} />
          <XAxis dataKey="label" tick={axis.tick} axisLine={axis.axisLine} tickLine={axis.tickLine} minTickGap={36} tickMargin={8} />
          <YAxis
            tick={axis.tick}
            axisLine={false}
            tickLine={false}
            width={yLabel ? 58 : 46}
            tickFormatter={fmtAxis}
            domain={['auto', 'auto']}
            label={yLabel ? { value: yLabel, angle: -90, position: 'insideLeft', style: axis.labelStyle, dx: 2 } : undefined}
          />
          <Tooltip content={tooltip} cursor={{ stroke: chrome.axis, strokeWidth: 1 }} isAnimationActive={false} />
          {!multi && series[0] && (
            <Area type="monotone" dataKey={series[0].name} stroke="none" fill={series[0].color} fillOpacity={0.1} isAnimationActive={false} legendType="none" activeDot={false} />
          )}
          {series.map((s) => (
            <Line
              key={s.name}
              type="monotone"
              dataKey={s.name}
              stroke={s.color}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              dot={rows.length <= 40 ? { r: 3, fill: s.color, stroke: chrome.surface, strokeWidth: 2 } : false}
              activeDot={{ r: 5, fill: s.color, stroke: chrome.surface, strokeWidth: 2 }}
              isAnimationActive={false}
              connectNulls={false}
            />
          ))}
          {brush && rows.length > 30 && <Brush dataKey="label" height={24} stroke={chrome.axis} fill={chrome.surface} travellerWidth={8} tickFormatter={() => ''} />}
        </ComposedChart>
      </ResponsiveContainer>
      </div>
    </ChartFrame>
  );
}
