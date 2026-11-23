import React from 'react';
import { inkOn } from '../../theme/colors.js';
import { useTheme } from '../../theme/ThemeContext.jsx';
import { fmt } from '../../lib/format.js';
import { ChartFrame } from './parts.jsx';

/**
 * Matrix heatmap rendered as a real <table> (row/column headers, keyboard
 * focusable cells when clickable). `colorOf(value)` returns the fill.
 *
 * rows: [{ label, cells: [{ value, title? }] }]
 */
export default function Heatmap({ rows, columns, colorOf, format = (v) => fmt(v, 1), onCellClick, legend, ariaLabel, cellMinWidth = 44, rowHeader = '' }) {
  const { chrome } = useTheme();
  return (
    <ChartFrame label={ariaLabel}>
      <div className="overflow-x-auto">
        <table className="w-full border-separate text-center text-xs" style={{ borderSpacing: 2 }}>
          <thead>
            <tr>
              <th scope="col" className="px-1 py-1 text-left font-medium text-fg2">
                {rowHeader}
              </th>
              {columns.map((c) => (
                <th key={c} scope="col" className="px-1 py-1 font-medium text-fg2" style={{ minWidth: cellMinWidth }}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label}>
                <th scope="row" className="whitespace-nowrap px-1 py-1 text-left font-medium text-fg2">
                  {row.label}
                </th>
                {row.cells.map((cell, i) => {
                  const has = cell.value != null && Number.isFinite(cell.value);
                  const fill = has ? colorOf(cell.value) : chrome.grid;
                  const content = has ? format(cell.value) : '–';
                  const title = cell.title || `${row.label}, ${columns[i]}: ${has ? format(cell.value) : 'no data'}`;
                  return (
                    <td key={i} className="p-0">
                      {onCellClick && has ? (
                        <button
                          type="button"
                          title={title}
                          onClick={() => onCellClick(row, i, cell)}
                          className="tabular block h-8 w-full rounded"
                          style={{ backgroundColor: fill, color: inkOn(fill) }}
                        >
                          {content}
                          <span className="sr-only">, {title}</span>
                        </button>
                      ) : (
                        <div title={title} className="tabular flex h-8 items-center justify-center rounded" style={{ backgroundColor: fill, color: has ? inkOn(fill) : chrome.muted }}>
                          {content}
                          <span className="sr-only">{title}</span>
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {legend && (
        <div className="mt-2 flex items-center gap-2 text-xs text-fg2">
          <span className="tabular">{legend.minLabel}</span>
          <span
            aria-hidden="true"
            className="h-2.5 w-40 rounded"
            style={{ background: `linear-gradient(90deg, ${legend.stops.join(',')})` }}
          />
          <span className="tabular">{legend.maxLabel}</span>
          {legend.caption && <span className="ml-2">{legend.caption}</span>}
        </div>
      )}
    </ChartFrame>
  );
}
