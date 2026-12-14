import Papa from 'papaparse';
import { pool } from './db.js';
import { invalidateCache } from './store.js';
import { cleanRow, findMissingColumns, resolveHeaders } from '../src/utils/validation.js';

export class IngestError extends Error {
  constructor(message, details = {}, status = 400) {
    super(message);
    this.details = details;
    this.status = status;
  }
}

export const SKIP_REASONS = ['invalid date', 'invalid coordinates', 'AQI out of range', 'no valid numeric values', 'duplicate station/date'];
const INSERT_BATCH_SIZE = 500;

/**
 * Parse, clean and store CSV text. Rows whose (station_id, date) already exist
 * are updated with the new values, so adding this year's file extends the past
 * data and corrects overlaps instead of duplicating them.
 */
export async function ingestCsvText(text, filename = 'upload.csv') {
  // Normalise line endings first: files with mixed CRLF/LF endings otherwise
  // make PapaParse's auto-detection merge several rows into one.
  const parsed = Papa.parse(text.replace(/\r\n?/g, '\n'), { header: true, skipEmptyLines: 'greedy', newline: '\n' });
  const fields = parsed.meta.fields || [];
  if (fields.length === 0 || parsed.data.length === 0) throw new IngestError('The CSV appears to be empty.');

  const missing = findMissingColumns(fields);
  if (missing.length > 0) {
    throw new IngestError(`Missing required column${missing.length > 1 ? 's' : ''}: ${missing.join(', ')}`, { missing });
  }
  const headerMap = resolveHeaders(fields);

  const skipped = Object.fromEntries(SKIP_REASONS.map((reason) => [reason, 0]));
  const seen = new Set();
  const clean = [];
  for (const row of parsed.data) {
    const result = cleanRow(row, headerMap);
    if (result.reason) {
      skipped[result.reason] += 1;
      continue;
    }
    const key = `${result.record.stationId}|${result.record.date}`;
    if (seen.has(key)) {
      skipped['duplicate station/date'] += 1;
      continue;
    }
    seen.add(key);
    clean.push(result.record);
  }

  return storeRecords(clean, { filename, received: parsed.data.length, skipped });
}

/**
 * Write cleaned records. `skipped` is a { reason: count } map recorded in the
 * upload history. Rows with an existing (station_id, date) are updated.
 */
export async function storeRecords(clean, { filename, received, skipped = {} }) {
  const skippedTotal = Object.values(skipped).reduce((a, b) => a + b, 0);
  const client = await pool.connect();
  const columns = `(date, city, country, continent, station_id, latitude, longitude, so2, no2, o3, co, pm25, pm10,
       aqi, temperature, humidity, wind_speed, upload_id)`;
  const conflictUpdate = `ON CONFLICT (station_id, date) DO UPDATE SET
      city = excluded.city, country = excluded.country, continent = excluded.continent,
      latitude = excluded.latitude, longitude = excluded.longitude,
      so2 = excluded.so2, no2 = excluded.no2, o3 = excluded.o3, co = excluded.co,
      pm25 = excluded.pm25, pm10 = excluded.pm10, aqi = excluded.aqi,
      temperature = excluded.temperature, humidity = excluded.humidity,
      wind_speed = excluded.wind_speed, upload_id = excluded.upload_id`;

  let inserted = 0;
  let updated = 0;
  let uploadId = null;

  await client.query('BEGIN');
  try {
    const upload = await client.query(
      `INSERT INTO uploads (filename, uploaded_at, rows_received, rows_inserted, rows_updated, rows_skipped, skipped_detail)
       VALUES ($1, $2, $3, 0, 0, $4, $5::jsonb) RETURNING id`,
      [filename, new Date().toISOString(), received, skippedTotal, JSON.stringify(skipped)],
    );
    uploadId = Number(upload.rows[0].id);
    for (let offset = 0; offset < clean.length; offset += INSERT_BATCH_SIZE) {
      const batch = clean.slice(offset, offset + INSERT_BATCH_SIZE);
      const values = [];
      const tuples = batch.map((r) => {
        const rowValues = [
          r.date, r.city, r.country, r.continent, r.stationId, r.latitude, r.longitude,
          r.so2, r.no2, r.o3, r.co, r.pm25, r.pm10, r.aqi, r.temperature, r.humidity, r.windSpeed, uploadId,
        ];
        return `(${rowValues.map((value) => {
          values.push(value);
          return `$${values.length}`;
        }).join(', ')})`;
      });
      const result = await client.query(
        `INSERT INTO measurements ${columns} VALUES ${tuples.join(', ')} ${conflictUpdate}
         RETURNING (xmax = 0) AS inserted`,
        values,
      );
      for (const row of result.rows) {
        if (row.inserted) inserted += 1;
        else updated += 1;
      }
    }
    await client.query('UPDATE uploads SET rows_inserted = $1, rows_updated = $2 WHERE id = $3', [inserted, updated, uploadId]);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }

  await invalidateCache();
  return { uploadId, filename, received, inserted, updated, skipped, skippedTotal };
}
