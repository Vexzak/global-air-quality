import React from 'react';
import { useSize } from '../../hooks/useSize.js';
import { useTheme } from '../../theme/ThemeContext.jsx';
import { fmt } from '../../lib/format.js';
import { ChartFrame } from './parts.jsx';

function niceTicks(min, max, count = 5) {
  const span = max - min || 1;
  const raw = span / count;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = (raw / pow < 1.5 ? 1 : raw / pow < 3 ? 2 : raw / pow < 7 ? 5 : 10) * pow;
  const start = Math.ceil(min / step) * step;
  const ticks = [];
  for (let v = start; v <= max + 1e-9; v += step) ticks.push(Number(v.toFixed(6)));
  return ticks;
}

/**
 * Horizontal box plots (min whisker, Q1-Q3 box, median) for several groups.
 * boxes: [{ name, q1, median, q3, whiskerLo, whiskerHi, count, outliers }]
 */
export default function BoxPlot({ boxes, meta, selected, onBoxClick, ariaLabel }) {
  const { series, chrome } = useTheme();
  const [ref, { width }] = useSize();
  const rowH = 34;
  const left = Math.min(150, Math.round(Math.max(...boxes.map((b) => b.name.length), 4) * 6.6) + 14);
  const right = 16;
  const top = 6;
  const bottom = 34;
  const height = top + boxes.length * rowH + bottom;

  const lo = Math.min(...boxes.map((b) => b.whiskerLo));
  const hi = Math.max(...boxes.map((b) => b.whiskerHi));
  const pad = (hi - lo) * 0.04;
  const domain = [Math.max(0, lo - pad) === 0 && lo >= 0 ? 0 : lo - pad, hi + pad];
  const plotW = Math.max(40, width - left - right);
  const x = (v) => left + ((v - domain[0]) / (domain[1] - domain[0])) * plotW;
  const ticks = niceTicks(domain[0], domain[1]);
  const unit = meta.unit && meta.unit !== 'index' ? ` ${meta.unit}` : '';

  return (
    <ChartFrame label={ariaLabel}>
      <div ref={ref} className="w-full">
        {width > 0 && (
          <svg width={width} height={height} className="block">
            {ticks.map((t) => (
              <g key={t}>
                <line x1={x(t)} x2={x(t)} y1={top} y2={height - bottom} stroke={chrome.grid} strokeWidth="1" />
                <text x={x(t)} y={height - bottom + 15} textAnchor="middle" fontSize="11" fill={chrome.muted}>
                  {fmt(t, 0)}
                </text>
              </g>
            ))}
            <text x={left + plotW / 2} y={height - 4} textAnchor="middle" fontSize="11" fill={chrome.text2}>
              {meta.label}
              {unit ? ` (${meta.unit})` : ''}
            </text>
            {boxes.map((b, i) => {
              const cy = top + i * rowH + rowH / 2;
              const dim = selected && selected !== b.name;
              const activate = () => onBoxClick?.(b);
              return (
                <g
                  key={b.name}
                  opacity={dim ? 0.4 : 1}
                  role={onBoxClick ? 'button' : 'img'}
                  tabIndex={onBoxClick ? 0 : undefined}
                  aria-label={`${b.name}: median ${fmt(b.median, 1)}, middle half ${fmt(b.q1, 1)} to ${fmt(b.q3, 1)}${unit}, ${fmt(b.count)} records`}
                  onClick={activate}
                  onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), activate())}
                  style={onBoxClick ? { cursor: 'pointer' } : undefined}
                >
                  <title>{`${b.name} - median ${fmt(b.median, 1)}${unit}; Q1 ${fmt(b.q1, 1)}; Q3 ${fmt(b.q3, 1)}; whiskers ${fmt(b.whiskerLo, 1)}-${fmt(b.whiskerHi, 1)}; ${fmt(b.outliers)} outliers; ${fmt(b.count)} records`}</title>
                  <rect x="0" y={cy - rowH / 2} width={width} height={rowH} fill="transparent" />
                  <text x={left - 8} y={cy + 4} textAnchor="end" fontSize="12" fill={chrome.text2}>
                    {b.name}
                  </text>
                  <line x1={x(b.whiskerLo)} x2={x(b.whiskerHi)} y1={cy} y2={cy} stroke={series[0]} strokeWidth="2" strokeLinecap="round" />
                  <rect x={x(b.q1)} y={cy - 8} width={Math.max(2, x(b.q3) - x(b.q1))} height="16" rx="4" fill={series[0]} fillOpacity="0.28" stroke={series[0]} strokeWidth="1.5" />
                  <line x1={x(b.median)} x2={x(b.median)} y1={cy - 8} y2={cy + 8} stroke={chrome.text} strokeWidth="2.5" strokeLinecap="round" />
                </g>
              );
            })}
          </svg>
        )}
      </div>
      <p className="mt-1 text-xs text-fg2">Box = middle 50% of records, line = median, whiskers = typical range (outliers beyond 1.5 × the box width are not drawn).</p>
    </ChartFrame>
  );
}
