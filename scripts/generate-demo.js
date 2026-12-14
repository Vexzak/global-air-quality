import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Papa from 'papaparse';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.join(root, 'src', 'full.csv');
const demoOutput = path.join(root, 'src', 'demo.csv');
const yearlyOutput = path.join(root, 'yearly-csv');

if (!fs.existsSync(source)) {
  throw new Error('src/full.csv was not found.');
}

const parsed = Papa.parse(fs.readFileSync(source, 'utf8'), {
  header: true,
  skipEmptyLines: 'greedy',
});

if (!parsed.meta.fields?.includes('date') || parsed.data.length === 0) {
  throw new Error('src/full.csv must contain a date column and data rows.');
}

function rowsForYear(year) {
  const rows = parsed.data.filter((row) => String(row.date || '').startsWith(`${year}-`));
  if (rows.length === 0) throw new Error(`No rows found for ${year} in src/full.csv.`);
  return rows;
}

function writeCsv(file, rows) {
  fs.writeFileSync(file, `${Papa.unparse({ fields: parsed.meta.fields, data: rows })}\n`, 'utf8');
}

writeCsv(demoOutput, rowsForYear(2020));
fs.mkdirSync(yearlyOutput, { recursive: true });

for (let year = 2021; year <= 2025; year += 1) {
  const rows = rowsForYear(year);
  const file = path.join(yearlyOutput, `air_quality_${year}.csv`);
  writeCsv(file, rows);
  console.log(`Created ${path.relative(root, file)} (${rows.length.toLocaleString()} rows).`);
}

console.log(`Created src/demo.csv (2020 baseline, ${rowsForYear(2020).length.toLocaleString()} rows).`);
