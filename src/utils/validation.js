import { COLUMN_NAMES, OPTIONAL_COLUMN_NAMES, REQUIRED_COLUMNS, VALID_RANGES } from '../config/datasetConfig.js';

/** Normalize a header for case/space/underscore-insensitive matching. */
export function normalizeHeader(header) {
  return String(header)
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_')
    .replace(/[()]/g, '')
    .replace(/[^a-z0-9_]/g, '');
}

/**
 * Build a map of logical field -> actual header name found in the file.
 * Missing fields are simply absent from the map.
 */
export function resolveHeaders(fields) {
  const lookup = new Map();
  for (const field of fields || []) lookup.set(normalizeHeader(field), field);
  const map = {};
  const allColumns = { ...COLUMN_NAMES, ...OPTIONAL_COLUMN_NAMES };
  for (const [logical, column] of Object.entries(allColumns)) {
    const actual = lookup.get(normalizeHeader(column));
    if (actual !== undefined) map[logical] = actual;
  }
  return map;
}

/** List the required columns that are not present in the file. */
export function findMissingColumns(fields) {
  const present = new Set((fields || []).map(normalizeHeader));
  return REQUIRED_COLUMNS.filter((column) => !present.has(normalizeHeader(column)));
}

export function toNumber(value) {
  if (value == null) return NaN;
  const raw = String(value).trim();
  if (raw === '') return NaN;
  const num = Number(raw);
  return Number.isFinite(num) ? num : NaN;
}

/** Parse a date value into an ISO YYYY-MM-DD string, or null when invalid. */
export function toDateISO(value) {
  if (value == null) return null;
  const raw = String(value).trim();
  if (raw === '') return null;
  // Reject plain numbers (epoch-like values) to avoid ambiguous parsing.
  if (/^-?\d+(\.\d+)?$/.test(raw)) {
    const year = Number(raw);
    if (year >= 1900 && year <= 2100) return `${year}-01-01`;
    return null;
  }
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  const year = parsed.getFullYear();
  if (year < 1900 || year > 2100) return null;
  return parsed.toISOString().slice(0, 10);
}

function cleanText(value, fallback = 'Unknown') {
  if (value == null) return fallback;
  const trimmed = String(value).trim();
  return trimmed === '' ? fallback : trimmed;
}

function inRange(value, range) {
  return Number.isFinite(value) && value >= range[0] && value <= range[1];
}

/**
 * Validate and clean a single parsed row.
 * Returns { record } on success or { reason } describing why it was skipped.
 */
export function cleanRow(row, headerMap) {
  const dateISO = toDateISO(row[headerMap.date]);
  if (!dateISO) return { reason: 'invalid date' };

  const aqi = toNumber(row[headerMap.aqi]);
  if (!inRange(aqi, VALID_RANGES.aqi)) return { reason: 'AQI out of range' };

  const latitude = toNumber(row[headerMap.latitude]);
  if (!inRange(latitude, VALID_RANGES.latitude)) return { reason: 'invalid coordinates' };

  const longitude = toNumber(row[headerMap.longitude]);
  if (!inRange(longitude, VALID_RANGES.longitude)) return { reason: 'invalid coordinates' };

  const numeric = {};
  for (const logical of ['so2', 'no2', 'o3', 'co', 'pm25', 'pm10', 'temperature', 'humidity', 'windSpeed']) {
    const value = toNumber(row[headerMap[logical]]);
    numeric[logical] = Number.isFinite(value) ? value : null;
  }

  // Every measurement column is optional but at least one must be usable,
  // otherwise the row cannot contribute to any analysis.
  const hasMeasurement = Object.values(numeric).some((value) => value != null);
  if (!hasMeasurement) return { reason: 'no valid numeric values' };

  const city = cleanText(row[headerMap.city]);
  const country = cleanText(row[headerMap.country]);
  const continent = cleanText(row[headerMap.continent]);
  const stationId = cleanText(row[headerMap.stationId]);

  return {
    record: {
      date: dateISO,
      timestamp: new Date(dateISO).getTime(),
      month: dateISO.slice(0, 7),
      year: dateISO.slice(0, 4),
      city,
      country,
      continent,
      stationId,
      latitude,
      longitude,
      aqi,
      ...numeric,
    },
  };
}
