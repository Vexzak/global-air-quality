import { pool } from './db.js';
import { computeDatasetSummary, computeFilterOptions } from '../src/utils/aggregations.js';

let records = [];
let uploads = [];
let dataset = null;
let version = 0;

export function getVersion() { return version; }

function asISODate(value) {
  return value instanceof Date ? value.toISOString().slice(0, 10) : String(value).slice(0, 10);
}

export async function loadStore() {
  const [measurementResult, uploadResult] = await Promise.all([
    pool.query('SELECT * FROM measurements ORDER BY date, station_id'),
    pool.query('SELECT * FROM uploads ORDER BY id DESC LIMIT 20'),
  ]);
  records = measurementResult.rows.map((r) => {
    const date = asISODate(r.date);
    return {
      date,
      timestamp: new Date(date).getTime(),
      month: date.slice(0, 7),
      year: date.slice(0, 4),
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
    };
  });
  uploads = uploadResult.rows.map((u) => ({
    id: Number(u.id),
    filename: u.filename,
    uploadedAt: u.uploaded_at,
    received: u.rows_received,
    inserted: u.rows_inserted,
    updated: u.rows_updated,
    skipped: u.rows_skipped,
    skippedDetail: u.skipped_detail || {},
  }));
  dataset = null;
  return records;
}

export function getRecords() { return records; }

export async function invalidateCache() {
  version += 1;
  await loadStore();
}

export function getDataset() {
  if (!dataset) {
    const tree = {};
    for (const r of records) {
      const countries = (tree[r.continent] ||= {});
      const cities = (countries[r.country] ||= new Set());
      cities.add(r.city);
    }
    for (const countries of Object.values(tree)) {
      for (const [country, cities] of Object.entries(countries)) countries[country] = [...cities].sort((a, b) => a.localeCompare(b));
    }
    dataset = {
      summary: computeDatasetSummary(records),
      options: { ...computeFilterOptions(records), tree },
    };
  }
  return { ...dataset, uploads };
}
