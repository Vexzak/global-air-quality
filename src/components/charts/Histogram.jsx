import React from 'react';
import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useTheme } from '../../theme/ThemeContext.jsx';
import { fmt, fmtCompact } from '../../lib/format.js';
import { ChartFrame, TooltipBox, useAxis } from './parts.jsx';

/** Histogram (zero baseline). `bins`: [{ x0, x1, count }]. Click a bin to filter by its range (AQI only). */
export default function Histogram({ bins, meta, median, onBinClick, height = 280, ariaLabel }) {
  const { series, chrome } = useTheme();
  const axis = useAxis();
  const step = bins.length ? bins[0].x1 - bins[0].x0 : 1;
  const decimals = step >= 1 ? 0 : 1;
  const rows = bins.map((b) => ({ ...b, label: fmt(b.x0, decimals) }));
  const medianBin = median != null ? rows.find((r) => median >= r.x0 && median < r.x1) || rows[rows.length - 1] : null;
  const unit = meta.unit && meta.unit !== 'index' ? ` ${meta.unit}` : '';

  const tooltip = ({ active, payload }) => {
    if (!active || !payload?.length) return null;
    const b = payload[0].payload;
    return (
      <TooltipBox
        title={`${fmt(b.x0, decimals)}–${fmt(b.x1, decimals)}${unit}`}
        rows={[{ color: series[0], label: 'Records', value: fmt(b.count) }]}
        footer={onBinClick ? 'Click to filter to this range' : undefined}
      />
    );
  };

  return (
    <ChartFrame label={ariaLabel} height={height}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 24, right: 12, left: 0, bottom: 18 }} barCategoryGap={1}>
          <CartesianGrid vertical={false} {...axis.grid} />
          <XAxis dataKey="label" tick={axis.tick} axisLine={axis.axisLine} tickLine={false} minTickGap={18} label={{ value: `${meta.label}${unit ? ` (${meta.unit})` : ''}`, position: 'insideBottom', offset: -10, style: axis.labelStyle }} />
          <YAxis tick={axis.tick} axisLine={false} tickLine={false} width={52} tickFormatter={(v) => fmtCompact(v)} domain={[0, 'auto']} label={{ value: 'Records', angle: -90, position: 'insideLeft', style: axis.labelStyle, dx: 2 }} />
          <Tooltip content={tooltip} cursor={{ fill: chrome.grid, opacity: 0.5 }} isAnimationActive={false} />
          <Bar
            dataKey="count"
            fill={series[0]}
            radius={[3, 3, 0, 0]}
            isAnimationActive={false}
            onClick={onBinClick ? (entry) => onBinClick(entry.payload ?? entry) : undefined}
            style={onBinClick ? { cursor: 'pointer' } : undefined}
          />
          {medianBin && (
            <ReferenceLine x={medianBin.label} stroke={chrome.text} strokeWidth={2} label={{ value: `Median ${fmt(median, meta.decimals)}`, position: 'top', fill: chrome.text2, fontSize: 11 }} />
          )}
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}
