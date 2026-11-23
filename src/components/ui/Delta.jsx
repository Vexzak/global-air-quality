import React from 'react';
import { fmt, fmtSigned, isNum } from '../../lib/format.js';

/**
 * Change vs a named period. Colour says whether the change is good or bad (not
 * just up or down), and an arrow + sign + text repeat it so colour is never alone.
 */
export default function Delta({ delta, goodDirection }) {
  if (!delta || !isNum(delta.diff)) return null;
  const up = delta.diff > 0;
  const flat = Math.abs(delta.diff) < 1e-9;
  const good = flat || !goodDirection ? null : (goodDirection === 'down') === !up;
  const tone = flat || good == null ? 'text-fg2' : good ? 'text-good' : 'text-bad';
  const value = delta.asPoints ? `${fmtSigned(delta.diff, 1)} pts` : isNum(delta.pct) ? `${fmtSigned(delta.pct, 1)}%` : fmtSigned(delta.diff, 1);
  const verdict = flat ? 'no change' : good == null ? (up ? 'increase' : 'decrease') : good ? 'improvement' : 'worsening';
  return (
    <p className={`flex flex-wrap items-center gap-x-1.5 text-xs font-medium ${tone}`}>
      <span aria-hidden="true">{flat ? '■' : up ? '▲' : '▼'}</span>
      <span className="tabular">{value}</span>
      <span className="sr-only">({verdict})</span>
      <span className="font-normal text-fg2">{delta.label}</span>
      <span className="sr-only">
        from {fmt(delta.previous, 1)} to {fmt(delta.current, 1)}
      </span>
    </p>
  );
}
