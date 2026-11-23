/** Small numeric helpers shared by the aggregations. */

export function mean(values) {
  if (!values || values.length === 0) return null;
  let sum = 0;
  for (let i = 0; i < values.length; i += 1) sum += values[i];
  return sum / values.length;
}

export function max(values) {
  if (!values || values.length === 0) return null;
  let m = -Infinity;
  for (let i = 0; i < values.length; i += 1) if (values[i] > m) m = values[i];
  return m;
}

export function min(values) {
  if (!values || values.length === 0) return null;
  let m = Infinity;
  for (let i = 0; i < values.length; i += 1) if (values[i] < m) m = values[i];
  return m;
}

/**
 * Pearson correlation coefficient for two equal-length arrays.
 * Returns null when the correlation is undefined (fewer than 2 pairs, or a
 * variable has zero variance) so the UI can show "Insufficient data".
 */
export function pearson(xs, ys) {
  const n = Math.min(xs.length, ys.length);
  if (n < 2) return null;
  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < n; i += 1) {
    sumX += xs[i];
    sumY += ys[i];
  }
  const meanX = sumX / n;
  const meanY = sumY / n;
  let cov = 0;
  let varX = 0;
  let varY = 0;
  for (let i = 0; i < n; i += 1) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    cov += dx * dy;
    varX += dx * dx;
    varY += dy * dy;
  }
  if (varX === 0 || varY === 0) return null;
  const r = cov / Math.sqrt(varX * varY);
  return Number.isFinite(r) ? r : null;
}

/** Deterministic evenly-spaced sample of at most `limit` items. */
export function sampleEvenly(array, limit) {
  if (array.length <= limit) return array.slice();
  const step = array.length / limit;
  const out = new Array(limit);
  for (let i = 0; i < limit; i += 1) out[i] = array[Math.floor(i * step)];
  return out;
}

export function formatNumber(value, decimals = 0) {
  if (value == null || !Number.isFinite(value)) return '—';
  return value.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}
