import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { initDb, pool } from '../server/db.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sqlitePath = path.join(root, 'data', 'air_quality.db');

function valuesClause(rows, jsonColumn = null) {
  let index = 1;
  const params = [];
  const tuples = rows.map((row) => `(${row.map((value, columnIndex) => {
    params.push(value);
    const placeholder = `$${index++}`;
    return columnIndex === jsonColumn ? `${placeholder}::jsonb` : placeholder;
  }).join(', ')})`);
  return { sql: tuples.join(', '), params };
}

async function insertRows(client, table, columns, rows, castJsonColumn = null) {
  const batchSize = 500;
  for (let offset = 0; offset < rows.length; offset += batchSize) {
    const batch = rows.slice(offset, offset + batchSize);
    const { sql, params } = valuesClause(batch, castJsonColumn == null ? null : castJsonColumn - 1);
    await client.query(`INSERT INTO ${table} (${columns.join(', ')}) VALUES ${sql}`, params);
  }
}

async function main() {
  if (!fs.existsSync(sqlitePath)) throw new Error(`SQLite database not found: ${sqlitePath}`);
  await initDb();
  const sqlite = new DatabaseSync(sqlitePath, { readOnly: true });
  const uploads = sqlite.prepare('SELECT * FROM uploads ORDER BY id').all();
  const measurements = sqlite.prepare('SELECT * FROM measurements ORDER BY id').all();
  sqlite.close();

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const count = await client.query(`SELECT
      (SELECT COUNT(*) FROM measurements) AS measurements,
      (SELECT COUNT(*) FROM uploads) AS uploads`);
    if (Number(count.rows[0].measurements) || Number(count.rows[0].uploads)) {
      throw new Error('Supabase target tables are not empty. Migration stopped without changing data.');
    }

    await insertRows(client, 'uploads',
      ['id', 'filename', 'uploaded_at', 'rows_received', 'rows_inserted', 'rows_updated', 'rows_skipped', 'skipped_detail'],
      uploads.map((u) => [u.id, u.filename, u.uploaded_at, u.rows_received, u.rows_inserted, u.rows_updated, u.rows_skipped, u.skipped_detail || '{}']),
      8,
    );
    await insertRows(client, 'measurements',
      ['id', 'date', 'city', 'country', 'continent', 'station_id', 'latitude', 'longitude', 'so2', 'no2', 'o3', 'co', 'pm25', 'pm10', 'aqi', 'temperature', 'humidity', 'wind_speed', 'upload_id'],
      measurements.map((m) => [m.id, m.date, m.city, m.country, m.continent, m.station_id, m.latitude, m.longitude, m.so2, m.no2, m.o3, m.co, m.pm25, m.pm10, m.aqi, m.temperature, m.humidity, m.wind_speed, m.upload_id]),
    );
    await client.query(`SELECT setval(pg_get_serial_sequence('uploads', 'id'), COALESCE((SELECT MAX(id) FROM uploads), 1), EXISTS(SELECT 1 FROM uploads))`);
    await client.query(`SELECT setval(pg_get_serial_sequence('measurements', 'id'), COALESCE((SELECT MAX(id) FROM measurements), 1), EXISTS(SELECT 1 FROM measurements))`);
    await client.query('COMMIT');
    console.log(`Migrated ${measurements.length.toLocaleString()} measurements and ${uploads.length.toLocaleString()} upload records.`);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error('[migration] stopped:', error.message);
  process.exitCode = 1;
});
