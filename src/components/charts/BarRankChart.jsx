import React from 'react';
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useTheme } from '../../theme/ThemeContext.jsx';
import { fmt } from '../../lib/format.js';
import { ChartFrame, TooltipBox, axisNumber, useAxis } from './parts.jsx';

/**
 * Horizontal ranked bars (zero baseline). Click a bar to filter by it.
 * data: [{ name, value, count? }]
 */
export default function BarRankChart({ data, unit = '', decimals = 1, selected, onBarClick, valueLabel = 'Value', countLabel = 'records', ariaLabel, height, color }) {
  const { series, chrome } = useTheme();
  const axis = useAxis();
  const fill = color || series[0];
  const longest = Math.max(4, ...data.map((d) => String(d.name).length));
  const labelWidth = Math.min(150, Math.round(longest * 6.6) + 12);
  const max = Math.max(0, ...data.map((d) => d.value));
  const chartHeight = height || Math.max(120, data.length * 30 + 34);

  const tooltip = ({ active, payload }) => {
    if (!active || !payload?.length) return null;
    const d = payload[0].payload;
    return (
      <TooltipBox
        title={d.name}
        rows={[{ color: fill, label: valueLabel, value: `${fmt(d.value, decimals)}${unit ? ` ${unit}` : ''}` }]}
        footer={d.count != null ? `${fmt(d.count)} ${countLabel}${onBarClick ? ' · click to filter' : ''}` : undefined}
      />
    );
  };

  return (
    <ChartFrame label={ariaLabel} height={chartHeight}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 64, left: 0, bottom: 0 }} barCategoryGap={6}>
          <CartesianGrid horizontal={false} {...axis.grid} />
          <XAxis type="number" domain={[0, 'dataMax']} tick={axis.tick} axisLine={false} tickLine={false} tickFormatter={axisNumber(max)} />
          <YAxis type="category" dataKey="name" width={labelWidth} tick={{ ...axis.tick, fill: chrome.text2 }} axisLine={axis.axisLine} tickLine={false} interval={0} />
          <Tooltip content={tooltip} cursor={{ fill: chrome.grid, opacity: 0.5 }} isAnimationActive={false} />
          <Bar
            dataKey="value"
            maxBarSize={20}
            radius={[0, 4, 4, 0]}
            isAnimationActive={false}
            onClick={onBarClick ? (entry) => onBarClick(entry.payload ?? entry) : undefined}
            style={onBarClick ? { cursor: 'pointer' } : undefined}
          >
            {data.map((d) => (
              <Cell key={d.name} fill={fill} fillOpacity={selected && selected !== d.name ? 0.35 : 1} />
            ))}
            <LabelList dataKey="value" position="right" formatter={(v) => fmt(v, decimals)} style={{ fill: chrome.text2, fontSize: 11 }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}
