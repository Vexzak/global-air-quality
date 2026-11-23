import {
  AQI_CATEGORIES,
  COLUMN_NAMES,
  OPTIONAL_COLUMN_NAMES,
  POLLUTANTS,
  ENVIRONMENTAL_FACTORS,
  MIN_RANKING_MEASUREMENTS,
  MAX_MAP_CELLS,
  SCATTER_SAMPLE_SIZE,
  ENV_SCATTER_SAMPLE_SIZE,
} from '../config/datasetConfig.js';
import { mean, max, pearson, sampleEvenly } from './statistics.js';
import { getAQICategory } from './aqiCategories.js';

/* ---------------------------------------------------------------------------
 * Filtering
 * ------------------------------------------------------------------------- */

const EMPTY_FILTERS = {
  startDate: '',
  endDate: '',
  continent: '',
  country: '',
  city: '',
  stationId: '',
  minAqi: '',
  maxAqi: '',
  categories: [],
};

export function normalizeFilters(filters) {
  return { ...EMPTY_FILTERS, ...(filters || {}) };
}

export function applyFilters(records, filters) {
  const f = normalizeFilters(filters);
  const minAqi = f.minAqi === '' ? -Infinity : Number(f.minAqi);
  const maxAqi = f.maxAqi === '' ? Infinity : Number(f.maxAqi);
  const hasMin = Number.isFinite(minAqi);
  const hasMax = Number.isFinite(maxAqi);
  const categories = Array.isArray(f.categories) && f.categories.length > 0 ? new Set(f.categories) : null;

  return records.filter((r) => {
    if (f.startDate && r.date < f.startDate) return false;
    if (f.endDate && r.date > f.endDate) return false;
    if (f.continent && r.continent !== f.continent) return false;
    if (f.country && r.country !== f.country) return false;
    if (f.city && r.city !== f.city) return false;
    if (f.stationId && r.stationId !== f.stationId) return false;
    if (hasMin && r.aqi < minAqi) return false;
    if (hasMax && r.aqi > maxAqi) return false;
    if (categories && !categories.has(getAQICategory(r.aqi)?.key)) return false;
    return true;
  });
}

/* ---------------------------------------------------------------------------
 * KPIs
 * ------------------------------------------------------------------------- */

export function computeKPIs(records) {
  const aqi = [];
  const pm25 = [];
  const pm10 = [];
  const countries = new Set();
  const cities = new Set();
  const stations = new Set();

  for (const r of records) {
    aqi.push(r.aqi);
    if (r.pm25 != null) pm25.push(r.pm25);
    if (r.pm10 != null) pm10.push(r.pm10);
    countries.add(r.country);
    cities.add(r.city);
    stations.add(r.stationId);
  }

  return {
    totalRecords: records.length,
    averageAqi: mean(aqi),
    highestAqi: max(aqi),
    averagePm25: mean(pm25),
    averagePm10: mean(pm10),
    countries: countries.size,
    cities: cities.size,
    stations: stations.size,
  };
}

/* ---------------------------------------------------------------------------
 * Monthly trend
 * ------------------------------------------------------------------------- */

function monthLabel(month) {
  const [y, m] = month.split('-');
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const idx = Number(m) - 1;
  return names[idx] ? `${names[idx]} ${y}` : month;
}

export function computeMonthly(records) {
  const buckets = new Map();
  for (const r of records) {
    let b = buckets.get(r.month);
    if (!b) {
      b = { month: r.month, sum: 0, count: 0 };
      buckets.set(r.month, b);
    }
    b.sum += r.aqi;
    b.count += 1;
  }
  return [...buckets.values()]
    .sort((a, b) => (a.month < b.month ? -1 : 1))
    .map((b) => ({ month: b.month, label: monthLabel(b.month), averageAqi: b.sum / b.count, count: b.count }));
}

/* ---------------------------------------------------------------------------
 * AQI category distribution
 * ------------------------------------------------------------------------- */

export function computeCategoryDistribution(records) {
  const counts = new Map(AQI_CATEGORIES.map((c) => [c.label, 0]));
  for (const r of records) {
    const category = getAQICategory(r.aqi);
    if (category) counts.set(category.label, (counts.get(category.label) || 0) + 1);
  }
  const total = records.length || 0;
  return AQI_CATEGORIES.map((c) => {
    const count = counts.get(c.label) || 0;
    return {
      label: c.label,
      shortLabel: c.label,
      color: c.color,
      count,
      percentage: total > 0 ? (count / total) * 100 : 0,
    };
  });
}

/* ---------------------------------------------------------------------------
 * Pollutant statistics
 * ------------------------------------------------------------------------- */

export function computePollutantStats(records) {
  return POLLUTANTS.map((p) => {
    const values = [];
    for (const r of records) {
      const value = r[p.key];
      if (value != null) values.push(value);
    }
    return {
      key: p.key,
      label: p.label,
      unit: p.unit,
      color: p.color,
      decimals: p.decimals,
      average: mean(values),
      maximum: max(values),
      count: values.length,
    };
  });
}

/* ---------------------------------------------------------------------------
 * Map grid cells
 * ------------------------------------------------------------------------- */

export function computeMapCells(records, cellSize) {
  const size = cellSize > 0 ? cellSize : 1;
  const cells = new Map();

  for (const r of records) {
    const latKey = Math.floor(r.latitude / size);
    const lonKey = Math.floor(r.longitude / size);
    const key = `${latKey}_${lonKey}`;
    let cell = cells.get(key);
    if (!cell) {
      cell = {
        key,
        latSum: 0,
        lonSum: 0,
        count: 0,
        aqiSum: 0,
        pm25Sum: 0,
        pm25Count: 0,
        pm10Sum: 0,
        pm10Count: 0,
        so2Sum: 0,
        so2Count: 0,
        no2Sum: 0,
        no2Count: 0,
        o3Sum: 0,
        o3Count: 0,
        cityCounts: new Map(),
        countryCounts: new Map(),
        latestDate: '',
      };
      cells.set(key, cell);
    }
    cell.latSum += r.latitude;
    cell.lonSum += r.longitude;
    cell.count += 1;
    cell.aqiSum += r.aqi;
    if (r.pm25 != null) { cell.pm25Sum += r.pm25; cell.pm25Count += 1; }
    if (r.pm10 != null) { cell.pm10Sum += r.pm10; cell.pm10Count += 1; }
    if (r.so2 != null) { cell.so2Sum += r.so2; cell.so2Count += 1; }
    if (r.no2 != null) { cell.no2Sum += r.no2; cell.no2Count += 1; }
    if (r.o3 != null) { cell.o3Sum += r.o3; cell.o3Count += 1; }
    cell.cityCounts.set(r.city, (cell.cityCounts.get(r.city) || 0) + 1);
    cell.countryCounts.set(r.country, (cell.countryCounts.get(r.country) || 0) + 1);
    if (r.date > cell.latestDate) cell.latestDate = r.date;
  }

  const safeDiv = (sum, count) => (count > 0 ? sum / count : null);
  const topOf = (map) => {
    let best = null;
    let bestCount = -1;
    for (const [name, count] of map) {
      if (count > bestCount) {
        best = name;
        bestCount = count;
      }
    }
    return best;
  };

  let list = [...cells.values()].map((c) => ({
    key: c.key,
    lat: c.latSum / c.count,
    lon: c.lonSum / c.count,
    count: c.count,
    averageAqi: c.aqiSum / c.count,
    pm25: safeDiv(c.pm25Sum, c.pm25Count),
    pm10: safeDiv(c.pm10Sum, c.pm10Count),
    so2: safeDiv(c.so2Sum, c.so2Count),
    no2: safeDiv(c.no2Sum, c.no2Count),
    o3: safeDiv(c.o3Sum, c.o3Count),
    city: topOf(c.cityCounts),
    country: topOf(c.countryCounts),
    date: c.latestDate,
  }));

  if (list.length > MAX_MAP_CELLS) {
    list = list.sort((a, b) => b.count - a.count).slice(0, MAX_MAP_CELLS);
  }
  return list;
}

/* ---------------------------------------------------------------------------
 * Scatter + correlation
 * ------------------------------------------------------------------------- */

export function computeScatter(records, xKey, yKey, limit = SCATTER_SAMPLE_SIZE) {
  const pairs = [];
  for (const r of records) {
    const x = r[xKey];
    const y = r[yKey];
    if (x == null || y == null) continue;
    pairs.push({ x, y, city: r.city, country: r.country, date: r.date });
  }
  const xs = pairs.map((p) => p.x);
  const ys = pairs.map((p) => p.y);
  return {
    sample: sampleEvenly(pairs, limit),
    total: pairs.length,
    shown: Math.min(pairs.length, limit),
    correlation: pearson(xs, ys),
    n: pairs.length,
  };
}

export function computeEnvironmental(records, aqiKey = 'aqi') {
  const out = {};
  for (const factor of ENVIRONMENTAL_FACTORS) {
    const result = computeScatter(records, factor.key, aqiKey, ENV_SCATTER_SAMPLE_SIZE);
    out[factor.key] = {
      key: factor.key,
      label: factor.label,
      unit: factor.unit,
      color: factor.color,
      correlation: result.correlation,
      n: result.n,
      sample: result.sample,
      total: result.total,
      shown: result.shown,
    };
  }
  return out;
}

/* ---------------------------------------------------------------------------
 * Location ranking
 * ------------------------------------------------------------------------- */

export function computeRanking(records, dimension, limit = 20) {
  const buckets = new Map();
  for (const r of records) {
    const name = r[dimension];
    if (!name) continue;
    let b = buckets.get(name);
    if (!b) {
      b = { name, sum: 0, count: 0 };
      buckets.set(name, b);
    }
    b.sum += r.aqi;
    b.count += 1;
  }
  const eligible = [...buckets.values()]
    .filter((b) => b.count >= MIN_RANKING_MEASUREMENTS)
    .map((b) => ({ name: b.name, averageAqi: b.sum / b.count, count: b.count }));

  return {
    dimension,
    threshold: MIN_RANKING_MEASUREMENTS,
    totalLocations: buckets.size,
    eligibleLocations: eligible.length,
    highest: eligible.sort((a, b) => b.averageAqi - a.averageAqi).slice(0, limit),
    lowest: [...eligible].sort((a, b) => a.averageAqi - b.averageAqi).slice(0, limit),
  };
}

/* ---------------------------------------------------------------------------
 * Insights
 * ------------------------------------------------------------------------- */

export function computeInsights({ monthly, rankingCity, rankingCountry, environmental, scatter }) {
  const insights = [];

  if (monthly.length >= 2) {
    const first = monthly[0];
    const last = monthly[monthly.length - 1];
    const delta = last.averageAqi - first.averageAqi;
    const pct = first.averageAqi !== 0 ? (delta / first.averageAqi) * 100 : null;
    insights.push({
      title: 'AQI change over the period',
      text:
        `The average AQI went from ${first.averageAqi.toFixed(1)} in ${first.label} to ${last.averageAqi.toFixed(1)} in ${last.label}` +
        ` — a change of ${delta >= 0 ? '+' : ''}${delta.toFixed(1)}` +
        `${pct != null ? ` (${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%)` : ''}.`,
    });
  } else {
    insights.push({ title: 'AQI change over the period', text: 'Insufficient data to determine a reliable trend.' });
  }

  if (monthly.length >= 1) {
    const highestMonth = monthly.reduce((a, b) => (b.averageAqi > a.averageAqi ? b : a));
    insights.push({
      title: 'Month with the highest average AQI',
      text: `${highestMonth.label} recorded the highest average AQI at ${highestMonth.averageAqi.toFixed(1)} across ${highestMonth.count.toLocaleString()} records.`,
    });
  } else {
    insights.push({ title: 'Month with the highest average AQI', text: 'Insufficient data to determine a reliable trend.' });
  }

  const topCity = rankingCity?.highest?.[0];
  if (topCity) {
    insights.push({
      title: 'Most polluted location',
      text: `${topCity.name} has the highest average AQI at ${topCity.averageAqi.toFixed(1)} across ${topCity.count.toLocaleString()} measurements (locations with fewer than ${MIN_RANKING_MEASUREMENTS} measurements excluded).`,
    });
  } else {
    insights.push({ title: 'Most polluted location', text: 'Insufficient data to determine a reliable trend.' });
  }

  const correlations = [
    scatter ? { label: 'PM2.5 vs AQI', value: scatter.correlation } : null,
    ...Object.values(environmental || {}).map((e) => ({ label: `${e.label} vs AQI`, value: e.correlation })),
  ].filter((c) => c && c.value != null && Number.isFinite(c.value));

  if (correlations.length > 0) {
    const strongest = correlations.reduce((a, b) => (Math.abs(b.value) > Math.abs(a.value) ? b : a));
    const direction = strongest.value >= 0 ? 'positive' : 'negative';
    insights.push({
      title: 'Strongest correlation',
      text: `The strongest relationship found is ${strongest.label} with a ${direction} Pearson correlation of ${strongest.value.toFixed(2)}. Correlation does not imply causation.`,
    });
  } else {
    insights.push({ title: 'Strongest correlation', text: 'Insufficient data to determine a reliable trend.' });
  }

  return insights;
}

/* ---------------------------------------------------------------------------
 * Dataset summary + filter options
 * ------------------------------------------------------------------------- */

export function computeDatasetSummary(records, columnCount = null) {
  const countries = new Set();
  const cities = new Set();
  const stations = new Set();
  let minDate = null;
  let maxDate = null;
  for (const r of records) {
    countries.add(r.country);
    cities.add(r.city);
    stations.add(r.stationId);
    if (minDate == null || r.date < minDate) minDate = r.date;
    if (maxDate == null || r.date > maxDate) maxDate = r.date;
  }
  return {
    recordCount: records.length,
    columnCount: columnCount ?? Object.keys({ ...COLUMN_NAMES, ...OPTIONAL_COLUMN_NAMES }).length,
    startDate: minDate,
    endDate: maxDate,
    countries: countries.size,
    cities: cities.size,
    stations: stations.size,
  };
}

export function computeFilterOptions(records) {
  const continents = new Set();
  const countries = new Set();
  const cities = new Set();
  const stations = new Set();
  const years = new Set();
  for (const r of records) {
    continents.add(r.continent);
    countries.add(r.country);
    cities.add(r.city);
    stations.add(r.stationId);
    years.add(r.year);
  }
  const sorted = (set) => [...set].filter(Boolean).sort((a, b) => a.localeCompare(b));
  return {
    continents: sorted(continents),
    countries: sorted(countries),
    cities: sorted(cities),
    stations: sorted(stations),
    years: [...years].filter(Boolean).sort(),
  };
}

/* ---------------------------------------------------------------------------
 * On-demand series (location comparison / year comparison)
 * ------------------------------------------------------------------------- */

export function computeSeries(records, filters, dimension, values) {
  const filtered = filters ? applyFilters(records, filters) : records;
  const wanted = new Set(values || []);
  const buckets = new Map();
  for (const r of filtered) {
    const name = r[dimension];
    if (!wanted.has(name)) continue;
    let byName = buckets.get(name);
    if (!byName) {
      byName = new Map();
      buckets.set(name, byName);
    }
    let b = byName.get(r.month);
    if (!b) {
      b = { month: r.month, sum: 0, count: 0 };
      byName.set(r.month, b);
    }
    b.sum += r.aqi;
    b.count += 1;
  }

  const months = new Set();
  for (const byName of buckets.values()) for (const month of byName.keys()) months.add(month);
  const sortedMonths = [...months].sort();

  let min = Infinity;
  let max = -Infinity;
  const series = (values || []).map((name) => {
    const byName = buckets.get(name) || new Map();
    const points = sortedMonths.map((month) => {
      const b = byName.get(month);
      const averageAqi = b ? b.sum / b.count : null;
      if (averageAqi != null) {
        if (averageAqi < min) min = averageAqi;
        if (averageAqi > max) max = averageAqi;
      }
      return { month, label: monthLabel(month), averageAqi, count: b ? b.count : 0 };
    });
    return { name, points };
  });

  return { series, months: sortedMonths.map((m) => ({ month: m, label: monthLabel(m) })), domain: { min, max } };
}

export function computeYearSeries(records, filters, years) {
  const filtered = filters ? applyFilters(records, filters) : records;
  const wanted = (years || []).map(String);
  const wantedSet = new Set(wanted);

  // month index 1..12 for each requested year
  const grid = new Map(); // year -> Map(monthIndex -> {sum,count})
  for (const year of wanted) grid.set(year, new Map());

  for (const r of filtered) {
    if (!wantedSet.has(r.year)) continue;
    const monthIndex = Number(r.month.slice(5, 7));
    const map = grid.get(r.year);
    let b = map.get(monthIndex);
    if (!b) {
      b = { sum: 0, count: 0 };
      map.set(monthIndex, b);
    }
    b.sum += r.aqi;
    b.count += 1;
  }

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  let min = Infinity;
  let max = -Infinity;
  const series = wanted.map((year) => {
    const map = grid.get(year);
    const points = monthNames.map((label, i) => {
      const b = map.get(i + 1);
      const averageAqi = b ? b.sum / b.count : null;
      if (averageAqi != null) {
        if (averageAqi < min) min = averageAqi;
        if (averageAqi > max) max = averageAqi;
      }
      return { monthIndex: i + 1, label, averageAqi, count: b ? b.count : 0 };
    });
    return { name: year, points };
  });

  return { series, domain: { min, max } };
}

/* ---------------------------------------------------------------------------
 * One-shot dashboard aggregation (used by the API server)
 * ------------------------------------------------------------------------- */

export function computeDashboard(records, filters, options = {}) {
  const filtered = applyFilters(records, filters);
  const rankingLimit = options.rankingLimit || 20;
  const cellSize = options.cellSize || 5;

  const monthly = computeMonthly(filtered);
  const rankingCity = computeRanking(filtered, 'city', rankingLimit);
  const rankingCountry = computeRanking(filtered, 'country', rankingLimit);
  const environmental = computeEnvironmental(filtered);
  const scatter = computeScatter(filtered, 'pm25', 'aqi', SCATTER_SAMPLE_SIZE);

  return {
    count: filtered.length,
    kpis: computeKPIs(filtered),
    monthly,
    categories: computeCategoryDistribution(filtered),
    pollutants: computePollutantStats(filtered),
    cells: options.includeCells === false ? [] : computeMapCells(filtered, cellSize),
    scatter,
    environmental,
    ranking: { city: rankingCity, country: rankingCountry },
    insights: computeInsights({ monthly, rankingCity, rankingCountry, environmental, scatter }),
  };
}
