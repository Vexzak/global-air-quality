import React, { useMemo } from 'react';
import { CartesianGrid, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from 'recharts';
import { useTheme } from '../../theme/ThemeContext.jsx';
import { fmt, fmtDate } from '../../lib/format.js';
import { ChartFrame, Legend, TooltipBox, axisNumber, useAxis } from './parts.jsx';

/**
 * Scatter of two metrics, coloured by group, with a least-squares trend line.
 * Past three groups the hues are no longer all-pairs safe, so the legend stays
 * visible and the tooltip always names the group.
 */
export default function ScatterPlot({ result, xMeta, yMeta, colorFor, height = 340, ariaLabel }) {
  const { chrome } = useTheme();
  const axis = useAxis();
  const groups = result.groups.length ? result.groups : ['All'];
  const byGroup = useMemo(() => {
    const map = new Map(groups.map((g) => [g, []]));
    for (const p of result.points) map.get(p.group)?.push(p);
    return map;
  }, [result.points, groups]);

  const xs = result.points.map((p) => p.x);
  const ys = result.points.map((p) => p.y);
  const xMax = xs.length ? Math.max(...xs) : 0;
  const yMax = ys.length ? Math.max(...ys) : 0;
  const trend =
    result.slope != null && result.xRange
      ? [
          { x: result.xRange[0], y: result.intercept + result.slope * result.xRange[0] },
          { x: result.xRange[1], y: result.intercept + result.slope * result.xRange[1] },
        ]
      : null;

  const label = (m) => `${m.label}${m.unit && m.unit !== 'index' ? ` (${m.unit})` : ''}`;
  const tooltip = ({ active, payload }) => {
    if (!active || !payload?.length) return null;
    const p = payload[0].payload;
    if (p.city == null) return null;
    return (
      <TooltipBox
        title={`${p.city}, ${p.country}`}
        rows={[
          { color: colorFor(p.group), label: xMeta.label, value: fmt(p.x, xMeta.decimals) },
          { label: yMeta.label, value: fmt(p.y, yMeta.decimals) },
        ]}
        footer={fmtDate(p.date)}
      />
    );
  };

  return (
    <ChartFrame label={ariaLabel} height={height}>
      <Legend items={groups.map((g) => ({ name: g, color: colorFor(g) }))} />
      <div className="min-h-0 flex-1">
        <ResponsiveContainer width="100%" height="100%">
        <ScatterChart margin={{ top: 8, right: 16, left: 0, bottom: 18 }}>
          <CartesianGrid {...axis.grid} />
          <XAxis type="number" dataKey="x" name={xMeta.label} tick={axis.tick} axisLine={axis.axisLine} tickLine={false} tickFormatter={axisNumber(xMax)} domain={['auto', 'auto']} label={{ value: label(xMeta), position: 'insideBottom', offset: -10, style: axis.labelStyle }} />
          <YAxis type="number" dataKey="y" name={yMeta.label} tick={axis.tick} axisLine={axis.axisLine} tickLine={false} width={58} tickFormatter={axisNumber(yMax)} domain={['auto', 'auto']} label={{ value: label(yMeta), angle: -90, position: 'insideLeft', style: axis.labelStyle, dx: 2 }} />
          <ZAxis range={[16, 16]} />
          <Tooltip content={tooltip} cursor={{ strokeDasharray: '0', stroke: chrome.axis }} isAnimationActive={false} />
          {groups.map((g) => (
            <Scatter key={g} name={g} data={byGroup.get(g)} fill={colorFor(g)} fillOpacity={0.5} isAnimationActive={false} />
          ))}
          {trend && <Scatter name="Trend" data={trend} line={{ stroke: chrome.text, strokeWidth: 2 }} shape={() => null} legendType="none" isAnimationActive={false} />}
        </ScatterChart>
      </ResponsiveContainer>
      </div>
    </ChartFrame>
  );
}
