import { AQI_CATEGORIES, METRICS, MIN_RANKING_MEASUREMENTS } from '../src/config/datasetConfig.js';
import { getAQICategory } from '../src/utils/aqiCategories.js';
import { pearson, sampleEvenly } from '../src/utils/statistics.js';

/**
 * Pure analytics over (already filtered) records. Everything here is computed
 * from the stored data; nothing is estimated or invented.
 */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const METRIC_BY_KEY = Object.fromEntries(METRICS.map((m) => [m.key, m]));

export function metricMeta(key) {
  return METRIC_BY_KEY[key] || METRIC_BY_KEY.aqi;
}

export function monthLabel(month) {
  const [y, m] = month.split('-');
  return MONTHS[Number(m) - 1] ? `${MONTHS[Number(m) - 1]} ${y}` : month;
}

function quantile(sorted, p) {
  if (sorted.length === 0) return null;
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

function sortedValues(records, key) {
  const out = [];
  for (const r of records) if (r[key] != null) out.push(r[key]);
  return Float64Array.from(out).sort();
}

function meanOf(arr) {
  if (arr.length === 0) return null;
  let sum = 0;
  for (let i = 0; i < arr.length; i += 1) sum += arr[i];
  return sum / arr.length;
}

/* ------------------------------------------------------------------ summary */

export function summaryStats(records) {
  return METRICS.map((m) => {
    const sorted = sortedValues(records, m.key);
    const n = sorted.length;
    const mean = meanOf(sorted);
    let variance = 0;
    for (let i = 0; i < n; i += 1) variance += (sorted[i] - mean) ** 2;
    return {
      key: m.key,
      label: m.label,
      unit: m.unit,
      decimals: m.decimals,
      count: n,
      missing: records.length - n,
      mean,
      std: n > 1 ? Math.sqrt(variance / (n - 1)) : null,
      min: n ? sorted[0] : null,
      q1: quantile(sorted, 0.25),
      median: quantile(sorted, 0.5),
      q3: quantile(sorted, 0.75),
      max: n ? sorted[n - 1] : null,
    };
  });
}

/* --------------------------------------------------------------- timeseries */

function weekStart(date) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

function bucketOf(r, granularity) {
  switch (granularity) {
    case 'day': return r.date;
    case 'week': return weekStart(r.date);
    case 'year': return r.year;
    default: return r.month;
  }
}

function bucketLabel(key, granularity) {
  return granularity === 'month' ? monthLabel(key) : key;
}

/**
 * Average of `metric` per time bucket. With `dimension` + `values` there is one
 * series per value (e.g. three cities), otherwise a single "All" series.
 */
export function timeseries(records, { metric = 'aqi', granularity = 'month', dimension, values } = {}) {
  const gran = ['day', 'week', 'month', 'year'].includes(granularity) ? granularity : 'month';
  const wanted = dimension && Array.isArray(values) && values.length > 0 ? new Set(values) : null;
  const names = wanted ? [...values] : ['All'];
  const buckets = new Map();
  let peak = null;

  const isCount = metric === 'count';
  for (const r of records) {
    const v = isCount ? 1 : r[metric];
    if (v == null) continue;
    let name = 'All';
    if (wanted) {
      name = r[dimension];
      if (!wanted.has(name)) continue;
    }
    const key = bucketOf(r, gran);
    let row = buckets.get(key);
    if (!row) {
      row = new Map();
      buckets.set(key, row);
    }
    let cell = row.get(name);
    if (!cell) {
      cell = { sum: 0, n: 0 };
      row.set(name, cell);
    }
    cell.sum += v;
    cell.n += 1;
  }

  const rows = [...buckets.keys()].sort().map((key) => {
    const row = { key, label: bucketLabel(key, gran), count: 0 };
    for (const name of names) {
      const cell = buckets.get(key).get(name);
      row[name] = cell ? (isCount ? cell.sum : cell.sum / cell.n) : null;
      if (cell) {
        row.count += cell.n;
        if (!peak || row[name] > peak.value) peak = { value: row[name], label: row.label, series: name };
      }
    }
    return row;
  });

  return { metric, granularity: gran, series: names, rows, peak };
}

/* ---------------------------------------------------------------- breakdown */

/** Counts of records per AQI category, grouped by a dimension (for stacked bars). */
export function breakdown(records, { dimension = 'year', limit = 12 } = {}) {
  const groups = new Map();
  for (const r of records) {
    const name = r[dimension];
    if (name == null) continue;
    let g = groups.get(name);
    if (!g) {
      g = { name, total: 0, counts: Object.fromEntries(AQI_CATEGORIES.map((c) => [c.key, 0])) };
      groups.set(name, g);
    }
    g.total += 1;
    const cat = getAQICategory(r.aqi);
    if (cat) g.counts[cat.key] += 1;
  }
  let list = [...groups.values()];
  const chronological = dimension === 'year' || dimension === 'month';
  list = chronological ? list.sort((a, b) => (a.name < b.name ? -1 : 1)) : list.sort((a, b) => b.total - a.total);
  const hidden = Math.max(0, list.length - limit);
  if (!chronological) list = list.slice(0, limit);
  else if (list.length > limit) list = list.slice(-limit);
  const rows = list.map((g) => ({
    name: dimension === 'month' ? monthLabel(g.name) : g.name,
    key: g.name,
    total: g.total,
    ...g.counts,
  }));
  return {
    dimension,
    hidden,
    categories: AQI_CATEGORIES.map((c) => ({ key: c.key, label: c.label, color: c.color })),
    rows,
  };
}

/* ------------------------------------------------------------------ compare */

/** Group averages (or max/median) of a metric, plus ranking and an exclusion count. */
export function compare(records, { dimension = 'country', metric = 'aqi', agg = 'mean', limit = 15, minCount = MIN_RANKING_MEASUREMENTS } = {}) {
  const groups = new Map();
  for (const r of records) {
    const v = r[metric];
    if (v == null) continue;
    const name = dimension === 'category' ? getAQICategory(r.aqi)?.label : r[dimension];
    if (!name) continue;
    let g = groups.get(name);
    if (!g) {
      g = { name, values: [] };
      groups.set(name, g);
    }
    g.values.push(v);
  }
  const all = [...groups.values()].map((g) => {
    const sorted = Float64Array.from(g.values).sort();
    let value;
    if (agg === 'max') value = sorted[sorted.length - 1];
    else if (agg === 'median') value = quantile(sorted, 0.5);
    else value = meanOf(sorted);
    return { name: g.name, value, count: sorted.length, min: sorted[0], max: sorted[sorted.length - 1] };
  });
  const eligible = all.filter((g) => g.count >= minCount);
  const desc = [...eligible].sort((a, b) => b.value - a.value);
  return {
    dimension,
    metric,
    agg,
    minCount,
    totalGroups: all.length,
    excluded: all.length - eligible.length,
    highest: desc.slice(0, limit),
    lowest: [...desc].reverse().slice(0, limit),
    all: desc.slice(0, Math.max(limit, 60)),
    // Natural order (chronological years, AQI categories from good to hazardous) for column charts.
    natural: (dimension === 'category'
      ? [...eligible].sort((a, b) => AQI_CATEGORIES.findIndex((c) => c.label === a.name) - AQI_CATEGORIES.findIndex((c) => c.label === b.name))
      : [...eligible].sort((a, b) => (a.name < b.name ? -1 : 1))
    ).slice(0, 60),
  };
}

/* ------------------------------------------------------------- distribution */

function niceStep(range, target) {
  if (range <= 0) return 1;
  const raw = range / target;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const f = raw / pow;
  return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * pow;
}

/** Histogram for one metric plus a box-plot summary per group. */
export function distribution(records, { metric = 'aqi', bins = 24, groupBy = 'continent', groupLimit = 12 } = {}) {
  const sorted = sortedValues(records, metric);
  const n = sorted.length;
  if (n === 0) return { metric, n: 0, histogram: [], boxes: [] };

  const lo = sorted[0];
  const hi = sorted[n - 1];
  const step = niceStep(hi - lo, bins);
  const start = Math.floor(lo / step) * step;
  const count = Math.max(1, Math.floor((hi - start) / step) + 1);
  const histogram = Array.from({ length: count }, (_, i) => ({ x0: start + i * step, x1: start + (i + 1) * step, count: 0 }));
  for (let i = 0; i < n; i += 1) histogram[Math.min(count - 1, Math.floor((sorted[i] - start) / step))].count += 1;

  const groups = new Map();
  for (const r of records) {
    const v = r[metric];
    const name = r[groupBy];
    if (v == null || !name) continue;
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(v);
  }
  const boxes = [...groups.entries()]
    .map(([name, vals]) => {
      const s = Float64Array.from(vals).sort();
      const q1 = quantile(s, 0.25);
      const q3 = quantile(s, 0.75);
      const iqr = q3 - q1;
      const loFence = q1 - 1.5 * iqr;
      const hiFence = q3 + 1.5 * iqr;
      let whiskerLo = s[0];
      let whiskerHi = s[s.length - 1];
      let outliers = 0;
      for (let i = 0; i < s.length; i += 1) {
        if (s[i] < loFence || s[i] > hiFence) outliers += 1;
      }
      for (let i = 0; i < s.length; i += 1) if (s[i] >= loFence) { whiskerLo = s[i]; break; }
      for (let i = s.length - 1; i >= 0; i -= 1) if (s[i] <= hiFence) { whiskerHi = s[i]; break; }
      return { name, count: s.length, min: s[0], max: s[s.length - 1], q1, median: quantile(s, 0.5), q3, whiskerLo, whiskerHi, outliers };
    })
    .filter((b) => b.count >= 5)
    .sort((a, b) => b.median - a.median);

  return {
    metric,
    groupBy,
    n,
    step,
    mean: meanOf(sorted),
    median: quantile(sorted, 0.5),
    histogram,
    boxes: boxes.slice(0, groupLimit),
    hiddenGroups: Math.max(0, boxes.length - groupLimit),
  };
}

/* ------------------------------------------------------------------ heatmap */

/** Average of a metric for each year x month cell (seasonality view). */
export function yearMonthHeatmap(records, { metric = 'aqi' } = {}) {
  const grid = new Map();
  for (const r of records) {
    const v = r[metric];
    if (v == null) continue;
    let row = grid.get(r.year);
    if (!row) {
      row = Array.from({ length: 12 }, () => ({ sum: 0, n: 0 }));
      grid.set(r.year, row);
    }
    const cell = row[Number(r.month.slice(5, 7)) - 1];
    cell.sum += v;
    cell.n += 1;
  }
  let min = Infinity;
  let max = -Infinity;
  const rows = [...grid.keys()].sort().map((year) => ({
    year,
    cells: grid.get(year).map((c, i) => {
      const value = c.n ? c.sum / c.n : null;
      if (value != null) {
        if (value < min) min = value;
        if (value > max) max = value;
      }
      return { month: MONTHS[i], value, count: c.n };
    }),
  }));
  return { metric, months: MONTHS, rows, min: Number.isFinite(min) ? min : null, max: Number.isFinite(max) ? max : null };
}

/** Pairwise Pearson correlation of every metric. */
export function correlationMatrix(records) {
  const keys = METRICS.map((m) => m.key);
  const matrix = keys.map(() => keys.map(() => null));
  for (let i = 0; i < keys.length; i += 1) {
    matrix[i][i] = 1;
    for (let j = i + 1; j < keys.length; j += 1) {
      const xs = [];
      const ys = [];
      for (const r of records) {
        const x = r[keys[i]];
        const y = r[keys[j]];
        if (x != null && y != null) {
          xs.push(x);
          ys.push(y);
        }
      }
      const r = pearson(xs, ys);
      matrix[i][j] = r;
      matrix[j][i] = r;
    }
  }
  return { metrics: METRICS.map((m) => ({ key: m.key, label: m.label })), matrix, n: records.length };
}

/* ------------------------------------------------------------------ scatter */

export function scatter(records, { x = 'pm25', y = 'aqi', colorBy = 'continent', limit = 3000 } = {}) {
  const pairs = [];
  for (const r of records) {
    if (r[x] == null || r[y] == null) continue;
    pairs.push({ x: r[x], y: r[y], group: colorBy ? r[colorBy] : 'All', city: r.city, country: r.country, date: r.date });
  }
  const xs = pairs.map((p) => p.x);
  const ys = pairs.map((p) => p.y);
  const n = pairs.length;
  const mx = meanOf(xs);
  const my = meanOf(ys);
  let cov = 0;
  let varX = 0;
  for (let i = 0; i < n; i += 1) {
    cov += (xs[i] - mx) * (ys[i] - my);
    varX += (xs[i] - mx) ** 2;
  }
  const slope = n > 1 && varX > 0 ? cov / varX : null;
  const sample = sampleEvenly(pairs, limit);
  let minX = Infinity;
  let maxX = -Infinity;
  for (let i = 0; i < n; i += 1) {
    if (xs[i] < minX) minX = xs[i];
    if (xs[i] > maxX) maxX = xs[i];
  }
  return {
    x,
    y,
    n,
    shown: sample.length,
    correlation: pearson(xs, ys),
    slope,
    intercept: slope == null ? null : my - slope * mx,
    xRange: n ? [minX, maxX] : null,
    points: sample,
    groups: [...new Set(sample.map((p) => p.group))],
  };
}

/* ------------------------------------------------------------------ overview */

function monthlyAggregates(records) {
  const m = new Map();
  for (const r of records) {
    let a = m.get(r.month);
    if (!a) {
      a = { month: r.month, n: 0, aqiSum: 0, pm25Sum: 0, pm25N: 0, above: 0 };
      m.set(r.month, a);
    }
    a.n += 1;
    a.aqiSum += r.aqi;
    if (r.pm25 != null) {
      a.pm25Sum += r.pm25;
      a.pm25N += 1;
    }
    if (r.aqi > 100) a.above += 1;
  }
  return [...m.values()].sort((a, b) => (a.month < b.month ? -1 : 1));
}

function windowTotals(list) {
  const t = { n: 0, aqiSum: 0, pm25Sum: 0, pm25N: 0, above: 0 };
  for (const a of list) {
    t.n += a.n;
    t.aqiSum += a.aqiSum;
    t.pm25Sum += a.pm25Sum;
    t.pm25N += a.pm25N;
    t.above += a.above;
  }
  return t;
}

function delta(current, previous, label, asPoints = false) {
  if (current == null || previous == null || !Number.isFinite(current) || !Number.isFinite(previous)) return null;
  const diff = current - previous;
  return {
    label,
    current,
    previous,
    diff,
    pct: !asPoints && previous !== 0 ? (diff / previous) * 100 : null,
    asPoints,
  };
}

export function overview(records) {
  const months = monthlyAggregates(records);
  let cur = null;
  let prev = null;
  let deltaLabel = '';
  if (months.length >= 24) {
    cur = months.slice(-12);
    prev = months.slice(-24, -12);
    deltaLabel = 'vs prior 12 months';
  } else if (months.length >= 2) {
    cur = months.slice(-1);
    prev = months.slice(-2, -1);
    deltaLabel = `vs ${monthLabel(prev[0].month)}`;
  }
  const c = cur ? windowTotals(cur) : null;
  const p = prev ? windowTotals(prev) : null;
  const avgAqi = (t) => (t && t.n ? t.aqiSum / t.n : null);
  const avgPm25 = (t) => (t && t.pm25N ? t.pm25Sum / t.pm25N : null);
  const shareAbove = (t) => (t && t.n ? (t.above / t.n) * 100 : null);

  const total = windowTotals(months);
  const last = months.slice(-24);
  const spark = {
    records: last.map((a) => a.n),
    aqi: last.map((a) => (a.n ? a.aqiSum / a.n : null)),
    pm25: last.map((a) => (a.pm25N ? a.pm25Sum / a.pm25N : null)),
    above: last.map((a) => (a.n ? (a.above / a.n) * 100 : null)),
  };

  let peak = null;
  const cities = new Set();
  const countries = new Set();
  const stations = new Set();
  for (const r of records) {
    cities.add(r.city);
    countries.add(r.country);
    stations.add(r.stationId);
    if (!peak || r.aqi > peak.aqi) peak = r;
  }

  const kpis = [
    { key: 'records', label: 'Records', unit: '', decimals: 0, value: records.length, delta: null, goodDirection: null, spark: spark.records, hint: 'Daily measurements matching the filters.' },
    {
      key: 'avgAqi', label: 'Average AQI', unit: 'index', decimals: 1, value: total.n ? total.aqiSum / total.n : null,
      delta: delta(avgAqi(c), avgAqi(p), deltaLabel), goodDirection: 'down', spark: spark.aqi, hint: 'Mean AQI. Lower is better.',
    },
    {
      key: 'peakAqi', label: 'Peak AQI', unit: 'index', decimals: 0, value: peak ? peak.aqi : null, delta: null, goodDirection: null, spark: null,
      context: peak ? `${peak.city}, ${peak.date}` : '', hint: 'Highest single AQI reading.',
    },
    {
      key: 'avgPm25', label: 'Average PM2.5', unit: 'µg/m³', decimals: 1, value: total.pm25N ? total.pm25Sum / total.pm25N : null,
      delta: delta(avgPm25(c), avgPm25(p), deltaLabel), goodDirection: 'down', spark: spark.pm25, hint: 'Mean fine-particle concentration.',
    },
    {
      key: 'above100', label: 'Records above AQI 100', unit: '%', decimals: 1, value: shareAbove(total),
      delta: delta(shareAbove(c), shareAbove(p), deltaLabel, true), goodDirection: 'down', spark: spark.above,
      hint: 'Share of records in an unhealthy category (AQI above 100).',
    },
    {
      key: 'cities', label: 'Monitored cities', unit: '', decimals: 0, value: cities.size, delta: null, goodDirection: null, spark: null,
      context: `${countries.size.toLocaleString()} countries · ${stations.size.toLocaleString()} stations`, hint: 'Distinct cities in the filtered data.',
    },
  ];

  const categories = AQI_CATEGORIES.map((cat) => ({ key: cat.key, label: cat.label, color: cat.color, count: 0, share: 0 }));
  const byKey = Object.fromEntries(categories.map((cat) => [cat.key, cat]));
  for (const r of records) {
    const cat = getAQICategory(r.aqi);
    if (cat) byKey[cat.key].count += 1;
  }
  for (const cat of categories) cat.share = records.length ? (cat.count / records.length) * 100 : 0;

  return { count: records.length, kpis, categories, deltaLabel };
}

/* ------------------------------------------------------------------ insights */

export function insights(records) {
  const out = [];
  if (records.length === 0) return out;

  // Year-over-year comparisons only use years with all 12 months present, so a
  // partly collected current year never looks like an improvement.
  const byYear = new Map();
  for (const r of records) {
    let y = byYear.get(r.year);
    if (!y) byYear.set(r.year, (y = { sum: 0, n: 0, months: new Set() }));
    y.sum += r.aqi;
    y.n += 1;
    y.months.add(r.month);
  }
  const years = [...byYear.keys()].filter((y) => byYear.get(y).months.size === 12).sort();
  if (years.length >= 2) {
    const a = byYear.get(years[0]);
    const b = byYear.get(years[years.length - 1]);
    const first = a.sum / a.n;
    const last = b.sum / b.n;
    const pct = first ? ((last - first) / first) * 100 : null;
    out.push({
      title: 'Long-term change',
      tone: last <= first ? 'good' : 'bad',
      text: `Average AQI was ${first.toFixed(1)} in ${years[0]} and ${last.toFixed(1)} in ${years[years.length - 1]}${pct != null ? ` (${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%)` : ''}.`,
    });
  }

  const moy = Array.from({ length: 12 }, () => ({ sum: 0, n: 0 }));
  for (const r of records) {
    const cell = moy[Number(r.month.slice(5, 7)) - 1];
    cell.sum += r.aqi;
    cell.n += 1;
  }
  const seasonal = moy.map((c, i) => ({ month: MONTHS[i], value: c.n ? c.sum / c.n : null })).filter((c) => c.value != null);
  if (seasonal.length >= 6) {
    const worst = seasonal.reduce((a, b) => (b.value > a.value ? b : a));
    const best = seasonal.reduce((a, b) => (b.value < a.value ? b : a));
    out.push({
      title: 'Seasonality',
      tone: 'info',
      text: `${worst.month} is the most polluted month on average (AQI ${worst.value.toFixed(1)}) and ${best.month} the cleanest (${best.value.toFixed(1)}).`,
    });
  }

  const cities = compare(records, { dimension: 'city', metric: 'aqi', limit: 1 });
  if (cities.highest[0] && cities.lowest[0]) {
    out.push({
      title: 'Most and least polluted city',
      tone: 'info',
      text: `${cities.highest[0].name} averages AQI ${cities.highest[0].value.toFixed(1)}; ${cities.lowest[0].name} averages ${cities.lowest[0].value.toFixed(1)}. Cities with fewer than ${MIN_RANKING_MEASUREMENTS} records are excluded.`,
    });
  }

  let above = 0;
  for (const r of records) if (r.aqi > 100) above += 1;
  out.push({
    title: 'Unhealthy exposure',
    tone: above / records.length > 0.5 ? 'bad' : 'info',
    text: `${((above / records.length) * 100).toFixed(1)}% of records (${above.toLocaleString()} of ${records.length.toLocaleString()}) are above AQI 100.`,
  });

  const corr = METRICS.filter((m) => m.key !== 'aqi')
    .map((m) => {
      const xs = [];
      const ys = [];
      for (const r of records) {
        if (r[m.key] != null) {
          xs.push(r[m.key]);
          ys.push(r.aqi);
        }
      }
      return { m, r: pearson(xs, ys) };
    })
    .filter((c) => c.r != null);
  if (corr.length > 0) {
    const top = corr.reduce((a, b) => (Math.abs(b.r) > Math.abs(a.r) ? b : a));
    out.push({
      title: 'Strongest link to AQI',
      tone: 'info',
      text: `${top.m.label} has the strongest ${top.r >= 0 ? 'positive' : 'negative'} correlation with AQI (r = ${top.r.toFixed(2)}). Correlation does not imply causation.`,
    });
  }

  if (years.length >= 2) {
    const perCountry = new Map();
    for (const r of records) {
      if (r.year !== years[0] && r.year !== years[years.length - 1]) continue;
      let c = perCountry.get(r.country);
      if (!c) perCountry.set(r.country, (c = { a: { sum: 0, n: 0 }, b: { sum: 0, n: 0 } }));
      const bucket = r.year === years[0] ? c.a : c.b;
      bucket.sum += r.aqi;
      bucket.n += 1;
    }
    const changes = [...perCountry.entries()]
      .filter(([, c]) => c.a.n >= MIN_RANKING_MEASUREMENTS && c.b.n >= MIN_RANKING_MEASUREMENTS)
      .map(([name, c]) => ({ name, diff: c.b.sum / c.b.n - c.a.sum / c.a.n }));
    if (changes.length >= 2) {
      const better = changes.reduce((a, b) => (b.diff < a.diff ? b : a));
      const worse = changes.reduce((a, b) => (b.diff > a.diff ? b : a));
      out.push({
        title: `Biggest movers, ${years[0]} to ${years[years.length - 1]}`,
        tone: 'info',
        text: `${better.name} improved most (${better.diff.toFixed(1)} AQI); ${worse.name} moved the other way (${worse.diff >= 0 ? '+' : ''}${worse.diff.toFixed(1)}).`,
      });
    }
  }
  return out;
}

/* ------------------------------------------------------------------ map */

export function mapData(records, { metric = 'aqi' } = {}) {
  const stations = new Map();
  const countries = new Map();
  for (const r of records) {
    const v = r[metric];
    if (v == null) continue;
    const key = r.stationId;
    let s = stations.get(key);
    if (!s) {
      s = { stationId: key, city: r.city, country: r.country, continent: r.continent, lat: r.latitude, lon: r.longitude, sum: 0, n: 0, aqiSum: 0, latest: '' };
      stations.set(key, s);
    }
    s.sum += v;
    s.aqiSum += r.aqi;
    s.n += 1;
    if (r.date > s.latest) s.latest = r.date;

    let c = countries.get(r.country);
    if (!c) countries.set(r.country, (c = { country: r.country, sum: 0, n: 0, cities: new Set() }));
    c.sum += v;
    c.n += 1;
    c.cities.add(r.city);
  }
  const locations = [...stations.values()]
    .map((s) => ({ stationId: s.stationId, city: s.city, country: s.country, continent: s.continent, lat: s.lat, lon: s.lon, value: s.sum / s.n, aqi: s.aqiSum / s.n, count: s.n, latest: s.latest }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 3000);
  const countryList = [...countries.values()].map((c) => ({ country: c.country, value: c.sum / c.n, count: c.n, cities: c.cities.size }));
  const vals = locations.map((l) => l.value);
  return {
    metric,
    locations,
    countries: countryList,
    domain: vals.length ? { min: Math.min(...vals), max: Math.max(...vals) } : null,
  };
}

/* ------------------------------------------------------------------ records */

const TABLE_COLUMNS = ['date', 'city', 'country', 'continent', 'stationId', 'aqi', 'pm25', 'pm10', 'no2', 'so2', 'o3', 'co', 'temperature', 'humidity', 'windSpeed', 'latitude', 'longitude'];

export function toTableRow(r) {
  const row = {};
  for (const k of TABLE_COLUMNS) row[k] = r[k];
  row.category = getAQICategory(r.aqi)?.label ?? null;
  return row;
}

export function queryRecords(records, { search = '', sortKey = 'date', sortDir = 'desc', page = 1, pageSize = 50 } = {}) {
  const q = String(search).trim().toLowerCase();
  let list = records;
  if (q) list = records.filter((r) => r.city.toLowerCase().includes(q) || r.country.toLowerCase().includes(q) || r.stationId.toLowerCase().includes(q));
  const key = [...TABLE_COLUMNS, 'category'].includes(sortKey) ? sortKey : 'date';
  const dir = sortDir === 'asc' ? 1 : -1;
  const valueOf = key === 'category' ? (r) => r.aqi : (r) => r[key];
  const sorted = [...list].sort((a, b) => {
    const x = valueOf(a);
    const y = valueOf(b);
    if (x == null && y == null) return 0;
    if (x == null) return 1;
    if (y == null) return -1;
    if (x < y) return -1 * dir;
    if (x > y) return 1 * dir;
    return a.stationId < b.stationId ? -1 : 1;
  });
  const size = Math.min(200, Math.max(10, Number(pageSize) || 50));
  const pages = Math.max(1, Math.ceil(sorted.length / size));
  const current = Math.min(pages, Math.max(1, Number(page) || 1));
  return {
    total: sorted.length,
    page: current,
    pages,
    pageSize: size,
    rows: sorted.slice((current - 1) * size, current * size).map(toTableRow),
  };
}

export function tableColumns() {
  return TABLE_COLUMNS;
}

/* ------------------------------------------------------------------ counts */

/** Number of records per value of a categorical column (bar chart of frequencies). */
export function counts(records, { dimension = 'country', limit = 15 } = {}) {
  const map = new Map();
  for (const r of records) {
    const name = dimension === 'category' ? getAQICategory(r.aqi)?.label : r[dimension];
    if (name == null || name === '') continue;
    map.set(name, (map.get(name) || 0) + 1);
  }
  let list = [...map.entries()].map(([name, count]) => ({ name, count }));
  const ordered = dimension === 'category' ? AQI_CATEGORIES.map((c) => c.label) : null;
  if (ordered) list.sort((a, b) => ordered.indexOf(a.name) - ordered.indexOf(b.name));
  else if (dimension === 'year' || dimension === 'month') list.sort((a, b) => (a.name < b.name ? -1 : 1));
  else list.sort((a, b) => b.count - a.count);
  const hidden = Math.max(0, list.length - limit);
  if (dimension === 'year' || dimension === 'month') list = list.slice(-limit);
  else list = list.slice(0, limit);
  const total = records.length;
  return { dimension, total, hidden, rows: list.map((r) => ({ ...r, share: total ? (r.count / total) * 100 : 0 })) };
}
