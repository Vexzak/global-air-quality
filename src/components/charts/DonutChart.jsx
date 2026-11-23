import React, { useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { useTheme } from '../../theme/ThemeContext.jsx';
import { fmt } from '../../lib/format.js';
import { ChartFrame, TooltipBox } from './parts.jsx';

/**
 * Donut for a small number of categories (<= 6). The list beside it repeats every
 * value, so nothing depends on colour alone, and doubles as the click-to-filter control.
 * data: [{ key, label, color, count, share }]
 */
export default function DonutChart({ data, total, centerLabel = 'records', activeKeys, onSliceClick, height = 240, ariaLabel }) {
  const { chrome } = useTheme();
  const [hovering, setHovering] = useState(false);
  const slices = data.filter((d) => d.count > 0);
  const active = (key) => !activeKeys || activeKeys.length === 0 || activeKeys.includes(key);

  const tooltip = ({ active: on, payload }) => {
    if (!on || !payload?.length) return null;
    const d = payload[0].payload;
    return <TooltipBox title={d.label} rows={[{ color: d.color, label: 'Records', value: fmt(d.count) }, { label: 'Share', value: `${fmt(d.share, 1)}%` }]} footer={onSliceClick ? 'Click to filter' : undefined} />;
  };

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <ChartFrame label={ariaLabel} height={height}>
        <div className="relative h-full w-[220px]" aria-hidden="true">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Tooltip content={tooltip} isAnimationActive={false} wrapperStyle={{ zIndex: 30, outline: 'none' }} />
              <Pie
                data={slices}
                dataKey="count"
                nameKey="label"
                rootTabIndex={-1}
                innerRadius="62%"
                outerRadius="92%"
                stroke={chrome.surface}
                strokeWidth={2}
                startAngle={90}
                endAngle={-270}
                isAnimationActive={false}
                onMouseEnter={() => setHovering(true)}
                onMouseLeave={() => setHovering(false)}
                onClick={onSliceClick ? (d) => onSliceClick(d.key ?? d.payload?.key) : undefined}
                style={onSliceClick ? { cursor: 'pointer' } : undefined}
              >
                {slices.map((d) => (
                  <Cell key={d.key} fill={d.color} fillOpacity={active(d.key) ? 1 : 0.3} />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
          <div className={`pointer-events-none absolute inset-0 z-0 flex flex-col items-center justify-center transition-opacity duration-100 ${hovering ? 'opacity-0' : 'opacity-100'}`}>
            <span className="tabular text-xl font-semibold text-fg">{fmt(total)}</span>
            <span className="text-xs text-fg2">{centerLabel}</span>
          </div>
        </div>
      </ChartFrame>
      <ul className="w-full min-w-0 flex-1 space-y-1" aria-label="AQI categories">
        {data.map((d) => (
          <li key={d.key}>
            <button
              type="button"
              disabled={!onSliceClick}
              aria-pressed={activeKeys ? activeKeys.includes(d.key) : undefined}
              onClick={() => onSliceClick?.(d.key)}
              className={`flex w-full items-center gap-2 rounded-md px-2 py-1 text-left text-xs ${onSliceClick ? 'hover:bg-surface2' : ''} ${active(d.key) ? '' : 'opacity-50'}`}
            >
              <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-sm border border-black/15" style={{ backgroundColor: d.color }} />
              <span className="min-w-0 flex-1 truncate text-fg">{d.label}</span>
              <span className="tabular text-fg2">{d.share > 0 && d.share < 0.05 ? '<0.1' : fmt(d.share, 1)}%</span>
              <span className="tabular w-16 text-right text-fg2">{fmt(d.count)}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
