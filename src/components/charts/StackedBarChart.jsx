import React from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useTheme } from '../../theme/ThemeContext.jsx';
import { fmt, fmtCompact } from '../../lib/format.js';
import { ChartFrame, Legend, TooltipBox, useAxis } from './parts.jsx';

/**
 * Stacked columns of AQI-category counts per group (optionally as 100%).
 * rows: [{ name, total, [categoryKey]: count }]   categories: [{ key, label, color }]
 */
export default function StackedBarChart({ rows, categories, percent = false, onSegmentClick, activeKeys, height = 300, ariaLabel }) {
  const { chrome } = useTheme();
  const axis = useAxis();

  const tooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    const row = payload[0].payload;
    return (
      <TooltipBox
        title={label}
        rows={[...categories]
          .reverse()
          .filter((c) => row[c.key] > 0)
          .map((c) => ({ color: c.color, label: c.label, value: `${fmt(row[c.key])} (${fmt((row[c.key] / row.total) * 100, 1)}%)` }))}
        footer={`${fmt(row.total)} records${onSegmentClick ? ' · click a segment to filter' : ''}`}
      />
    );
  };

  return (
    <ChartFrame label={ariaLabel} height={height}>
      <Legend items={categories} onToggle={onSegmentClick} activeKeys={activeKeys} />
      <div className="min-h-0 flex-1">
        <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} stackOffset={percent ? 'expand' : 'none'} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap="22%">
          <CartesianGrid vertical={false} {...axis.grid} />
          <XAxis dataKey="name" tick={axis.tick} axisLine={axis.axisLine} tickLine={false} tickMargin={8} interval={0} />
          <YAxis
            tick={axis.tick}
            axisLine={false}
            tickLine={false}
            width={percent ? 44 : 52}
            tickFormatter={percent ? (v) => `${Math.round(v * 100)}%` : (v) => fmtCompact(v)}
            domain={percent ? [0, 1] : [0, 'auto']}
            label={{ value: percent ? 'Share of records' : 'Records', angle: -90, position: 'insideLeft', style: axis.labelStyle, dx: 2 }}
          />
          <Tooltip content={tooltip} cursor={{ fill: chrome.grid, opacity: 0.45 }} isAnimationActive={false} />
          {categories.map((c) => (
            <Bar
              key={c.key}
              dataKey={c.key}
              stackId="aqi"
              fill={c.color}
              stroke={chrome.surface}
              strokeWidth={2}
              maxBarSize={56}
              isAnimationActive={false}
              fillOpacity={activeKeys && activeKeys.length > 0 && !activeKeys.includes(c.key) ? 0.3 : 1}
              onClick={onSegmentClick ? () => onSegmentClick(c.key) : undefined}
              style={onSegmentClick ? { cursor: 'pointer' } : undefined}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
      </div>
    </ChartFrame>
  );
}
