import { db } from './db.js';
import { computeDatasetSummary, computeFilterOptions } from '../src/utils/aggregations.js';

/**
 * Read-side of the database. Rows are loaded once into memory in the same shape
 * the shared aggregation code already expects, and the cache is dropped whenever
 * new data is ingested.
 */

let records = null;
let dataset = null;
let version = 0;

/** Bumps whenever stored data changes, so derived caches can drop themselves. */
export function getVersion() {
  return version;
}

function loadRecords() {
  const rows = db.prepare('SELECT * FROM measurements ORDER BY date, station_id').all();
  return rows.map((r) => ({
    date: r.date,
    timestamp: new Date(r.date).getTime(),
    month: r.date.slice(0, 7),
    year: r.date.slice(0, 4),
    city: r.city,
    country: r.country,
    continent: r.continent,
    stationId: r.station_id,
    latitude: r.latitude,
    longitude: r.longitude,
    aqi: r.aqi,
    so2: r.so2,
    no2: r.no2,
    o3: r.o3,
    co: r.co,
    pm25: r.pm25,
    pm10: r.pm10,
    temperature: r.temperature,
    humidity: r.humidity,
    windSpeed: r.wind_speed,
  }));
}

export function getRecords() {
  if (!records) records = loadRecords();
  return records;
}

export function invalidateCache() {
  version += 1;
  records = null;
  dataset = null;
}

function recentUploads(limit = 20) {
  return db
    .prepare('SELECT * FROM uploads ORDER BY id DESC LIMIT ?')
    .all(limit)
    .map((u) => ({
      id: u.id,
      filename: u.filename,
      uploadedAt: u.uploaded_at,
      received: u.rows_received,
      inserted: u.rows_inserted,
      updated: u.rows_updated,
      skipped: u.rows_skipped,
      skippedDetail: JSON.parse(u.skipped_detail || '{}'),
    }));
}

/** Summary + filter options + upload history for the whole stored dataset. */
export function getDataset() {
  if (!dataset) {
    const all = getRecords();
    // continent -> country -> cities, so the filter selects can cascade.
    const tree = {};
    for (const r of all) {
      const countries = (tree[r.continent] ||= {});
      const cities = (countries[r.country] ||= new Set());
      cities.add(r.city);
    }
    for (const countries of Object.values(tree)) {
      for (const [country, cities] of Object.entries(countries)) countries[country] = [...cities].sort((a, b) => a.localeCompare(b));
    }
    dataset = {
      summary: computeDatasetSummary(all),
      options: { ...computeFilterOptions(all), tree },
    };
  }
  return { ...dataset, uploads: recentUploads() };
}
