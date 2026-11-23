import React from 'react';
import { useTheme } from '../../theme/ThemeContext.jsx';

/** Tiny trend line: muted history, accent end-dot. Decorative (the value is in the card). */
export default function Sparkline({ values, width = 96, height = 30 }) {
  const { chrome, series } = useTheme();
  const pts = (values || []).map((v, i) => ({ v, i })).filter((p) => typeof p.v === 'number' && Number.isFinite(p.v));
  if (pts.length < 2) return null;
  const min = Math.min(...pts.map((p) => p.v));
  const max = Math.max(...pts.map((p) => p.v));
  const span = max - min || 1;
  const last = values.length - 1;
  const x = (i) => 3 + (i / last) * (width - 6);
  const y = (v) => height - 4 - ((v - min) / span) * (height - 8);
  const path = pts.map((p, k) => `${k === 0 ? 'M' : 'L'}${x(p.i).toFixed(1)} ${y(p.v).toFixed(1)}`).join(' ');
  const end = pts[pts.length - 1];
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <path d={path} fill="none" stroke={chrome.muted} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={x(end.i)} cy={y(end.v)} r="4" fill={series[0]} stroke={chrome.surface} strokeWidth="2" />
    </svg>
  );
}
