import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initDb, pool } from './db.js';
import { ingestCsvText } from './ingest.js';

/**
 * Loads the historical dataset (src/full.csv) into an empty database.
 * Run automatically on first start, or manually with `npm run seed`.
 * This is the user's own data, not generated sample data.
 */
const SEED_FILE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'full.csv');

export async function seedIfEmpty() {
  const { rows } = await pool.query('SELECT COUNT(*) AS n FROM measurements');
  if (Number(rows[0].n) > 0) return null;
  if (!fs.existsSync(SEED_FILE)) {
    console.log('[seed] Database is empty and no src/full.csv found. Upload a CSV to begin.');
    return null;
  }
  console.log('[seed] Empty database - importing historical data from src/full.csv ...');
  const result = await ingestCsvText(fs.readFileSync(SEED_FILE, 'utf8'), 'full.csv');
  console.log(`[seed] Imported ${result.inserted.toLocaleString()} rows (${result.skippedTotal} skipped).`);
  return result;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  initDb().then(seedIfEmpty).catch((error) => {
    console.error('[seed] failed:', error);
    process.exitCode = 1;
  }).finally(() => pool.end());
}
