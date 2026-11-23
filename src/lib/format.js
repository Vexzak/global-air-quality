const cache = new Map();
function nf(decimals, extra = {}) {
  const key = `${decimals}|${JSON.stringify(extra)}`;
  if (!cache.has(key)) {
    cache.set(key, new Intl.NumberFormat('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals, ...extra }));
  }
  return cache.get(key);
}

export const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

export function fmt(value, decimals = 0) {
  return isNum(value) ? nf(decimals).format(value) : '—';
}

export function fmtCompact(value) {
  if (!isNum(value)) return '—';
  return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(value);
}

export function fmtSigned(value, decimals = 1) {
  if (!isNum(value)) return '—';
  const s = nf(decimals).format(Math.abs(value));
  return `${value > 0 ? '+' : value < 0 ? '−' : ''}${s}`;
}

export function fmtPct(value, decimals = 1) {
  return isNum(value) ? `${nf(decimals).format(value)}%` : '—';
}

/** "2026-01-05" -> "Jan 5, 2026" (UTC, so no timezone drift). */
export function fmtDate(iso) {
  if (!iso) return '—';
  const d = new Date(`${String(iso).slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return String(iso);
  return new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' }).format(d);
}

export function fmtDateTime(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(d);
}

/** Value with its unit, e.g. "32.7 µg/m³". `meta` is a METRICS entry. */
export function withUnit(value, meta) {
  if (!isNum(value)) return '—';
  const unit = meta?.unit && meta.unit !== 'index' ? ` ${meta.unit}` : '';
  return `${fmt(value, meta?.decimals ?? 1)}${unit}`;
}

export function plural(n, one, many = `${one}s`) {
  return `${fmt(n)} ${n === 1 ? one : many}`;
}
