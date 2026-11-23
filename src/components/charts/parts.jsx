import React from 'react';
import { useTheme } from '../../theme/ThemeContext.jsx';
import { fmt, fmtCompact } from '../../lib/format.js';

/** Legend: always present for 2+ series. Swatch carries the colour; text stays on ink tokens. */
export function Legend({ items, onToggle, activeKeys, line = false }) {
  if (!items || items.length < 2) return null;
  return (
    <ul className="mb-2 flex flex-wrap gap-x-3 gap-y-1" aria-label="Legend">
      {items.map((item) => {
        const key = item.key ?? item.name;
        const dim = activeKeys && activeKeys.length > 0 && !activeKeys.includes(key);
        const content = (
          <>
            <span
              aria-hidden="true"
              className={line ? 'h-0.5 w-4 rounded' : 'h-2.5 w-2.5 rounded-sm'}
              style={{ backgroundColor: item.color, opacity: dim ? 0.35 : 1 }}
            />
            <span className={dim ? 'text-fg3' : 'text-fg2'}>{item.label ?? item.name}</span>
          </>
        );
        return (
          <li key={key}>
            {onToggle ? (
              <button
                type="button"
                onClick={() => onToggle(key)}
                aria-pressed={activeKeys ? activeKeys.includes(key) : undefined}
                className="inline-flex min-h-[24px] items-center gap-1.5 rounded px-1 text-xs hover:bg-surface2"
              >
                {content}
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs">{content}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Shared tooltip body. `rows`: [{ color, label, value }]. */
export function TooltipBox({ title, rows, footer }) {
  return (
    <div className="pointer-events-none min-w-[140px] max-w-[260px] rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-pop">
      {title && <p className="mb-1 font-semibold text-fg">{title}</p>}
      <ul className="space-y-0.5">
        {rows.map((r, i) => (
          <li key={i} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-fg2">
              {r.color && <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ backgroundColor: r.color }} />}
              {r.label}
            </span>
            <span className="tabular font-medium text-fg">{r.value}</span>
          </li>
        ))}
      </ul>
      {footer && <p className="mt-1 text-fg2">{footer}</p>}
    </div>
  );
}

export function useAxis() {
  const { chrome } = useTheme();
  return {
    tick: { fill: chrome.text2, fontSize: 11 },
    axisLine: { stroke: chrome.axis },
    tickLine: false,
    grid: { stroke: chrome.grid, strokeWidth: 1 },
    labelStyle: { fill: chrome.text2, fontSize: 11 },
  };
}

/** Axis number format: full under 10,000, compact above; one style per axis. */
export function axisNumber(max) {
  return (v) => (Math.abs(max) >= 10000 ? fmtCompact(v) : fmt(v, Math.abs(max) < 10 && !Number.isInteger(v) ? 1 : 0));
}

export function ChartFrame({ label, children, height }) {
  return (
    <div role="group" aria-roledescription="chart" aria-label={label} style={height ? { height } : undefined} className={height ? 'flex flex-col' : undefined}>
      {children}
    </div>
  );
}
