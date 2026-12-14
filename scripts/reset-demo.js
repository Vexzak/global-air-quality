import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import readline from 'node:readline';
import { initDb, pool } from '../server/db.js';
import { ingestCsvText } from '../server/ingest.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const demoFile = path.join(root, 'src', 'demo.csv');

async function confirm() {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question('Replace all existing measurements and upload history with the 2020 baseline from full.csv? (yes/no): ', (answer) => {
      rl.close();
      resolve(answer.trim().toLowerCase() === 'yes');
    });
  });
}

async function main() {
  if (!fs.existsSync(demoFile)) {
    throw new Error('src/demo.csv not found. Run npm run demo:generate first.');
  }
  if (!(await confirm())) {
    console.log('Demo reset cancelled.');
    await pool.end();
    return;
  }

  await initDb();
  await pool.query('TRUNCATE TABLE uploads, measurements RESTART IDENTITY CASCADE');
  const result = await ingestCsvText(fs.readFileSync(demoFile, 'utf8'), 'air_quality_2020.csv');
  console.log(`2020 baseline reset complete: ${result.inserted.toLocaleString()} rows loaded.`);
  await pool.end();
}

main().catch((error) => {
  console.error(`[demo reset] failed: ${error.message}`);
  process.exitCode = 1;
});
