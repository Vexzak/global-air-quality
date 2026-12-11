import crypto from 'node:crypto';
import Papa from 'papaparse';
import { pool } from './db.js';
import { IngestError, SKIP_REASONS, storeRecords } from './ingest.js';
import { COLUMN_NAMES, FIELD_SPECS, OPTIONAL_COLUMN_NAMES } from '../src/config/datasetConfig.js';
import { cleanRow, normalizeHeader, resolveHeaders, toDateISO, toNumber } from '../src/utils/validation.js';

/**
 * Staged uploads: a CSV is parsed and held in memory (never saved) until the user
 * has reviewed it. Nothing reaches the database before `commitStage`.
 */

const TTL_MS = 30 * 60 * 1000;
const MAX_STAGES = 3;
const stages = new Map();

const IDENTITY_KEYS = ['date', 'city', 'stationId'];
const KNOWN = new Set([...Object.values(COLUMN_NAMES), ...Object.values(OPTIONAL_COLUMN_NAMES)].map(normalizeHeader));
const SPEC_BY_KEY = Object.fromEntries(FIELD_SPECS.map((s) => [s.key, s]));

function prune() {
  const now = Date.now();
  for (const [token, stage] of stages) if (now - stage.touched > TTL_MS) stages.delete(token);
  while (stages.size >= MAX_STAGES) stages.delete(stages.keys().next().value);
}

export function getStage(token) {
  const stage = stages.get(token);
  if (!stage || Date.now() - stage.touched > TTL_MS) {
    stages.delete(token);
    throw new IngestError('This upload session has expired. Please upload the file again.', { code: 'expired' }, 410);
  }
  stage.touched = Date.now();
  return stage;
}

export function discardStage(token) {
  stages.delete(token);
}

/* ---------------------------------------------------------------- inspection */

const isBlank = (value) => value == null || String(value).trim() === '';

/** Returns null when a cell is fine, otherwise { type: 'blank' | 'invalid', reason }. */
function inspectCell(spec, raw) {
  if (isBlank(raw)) return spec.required ? { type: 'blank', reason: 'Value is blank' } : null;
  if (spec.type === 'date') {
    return toDateISO(raw) ? null : { type: 'invalid', reason: 'Not a valid date (use YYYY-MM-DD)' };
  }
  if (spec.type === 'number') {
    const n = toNumber(raw);
    if (!Number.isFinite(n)) return { type: 'invalid', reason: 'Not a number' };
    if (spec.min != null && n < spec.min) return { type: 'invalid', reason: `Below the minimum of ${spec.min}` };
    if (spec.max != null && n > spec.max) return { type: 'invalid', reason: `Above the maximum of ${spec.max}` };
  }
  return null;
}

function rowIssues(stage, row) {
  let issues = null;
  for (const spec of FIELD_SPECS) {
    const issue = inspectCell(spec, row[stage.headerMap[spec.key]]);
    if (issue) (issues ||= {})[spec.key] = issue;
  }
  return issues;
}

function scan(stage) {
  const blank = new Map();
  const invalid = new Map();
  const problemRows = [];
  const blankRows = new Set();
  const invalidRows = new Set();

  stage.rows.forEach((row, index) => {
    const issues = rowIssues(stage, row);
    if (!issues) return;
    problemRows.push(index);
    for (const [key, issue] of Object.entries(issues)) {
      if (issue.type === 'blank') {
        blank.set(key, (blank.get(key) || 0) + 1);
        blankRows.add(index);
      } else {
        const entry = invalid.get(key) || { count: 0, reason: issue.reason, example: String(row[stage.headerMap[key]]).slice(0, 40) };
        entry.count += 1;
        invalid.set(key, entry);
        invalidRows.add(index);
      }
    }
  });

  stage.problemRows = problemRows;
  const label = (key) => ({ key, column: SPEC_BY_KEY[key].column, label: SPEC_BY_KEY[key].label });
  return {
    blanks: {
      cellCount: [...blank.values()].reduce((a, b) => a + b, 0),
      rowCount: blankRows.size,
      byColumn: [...blank.entries()].map(([key, count]) => ({ ...label(key), count })).sort((a, b) => b.count - a.count),
    },
    invalid: {
      cellCount: [...invalid.values()].reduce((a, e) => a + e.count, 0),
      rowCount: invalidRows.size,
      byColumn: [...invalid.entries()].map(([key, e]) => ({ ...label(key), ...e })).sort((a, b) => b.count - a.count),
    },
  };
}

/** Duplicates inside the file and overlap with what is already stored. */
async function planWrites(stage) {
  const problem = new Set(stage.problemRows);
  const seen = new Set();
  const keys = [];
  let duplicatesInFile = 0;
  let willInsert = 0;
  let willUpdate = 0;
  stage.rows.forEach((row, index) => {
    if (problem.has(index)) return;
    const station = String(row[stage.headerMap.stationId]).trim();
    const date = toDateISO(row[stage.headerMap.date]);
    const key = `${station}|${date}`;
    if (seen.has(key)) {
      duplicatesInFile += 1;
      return;
    }
    seen.add(key);
    keys.push([station, date]);
  });
  const existing = new Set();
  for (let offset = 0; offset < keys.length; offset += 500) {
    const batch = keys.slice(offset, offset + 500);
    const values = [];
    const placeholders = batch.map(([station, date], i) => {
      values.push(station, date);
      return `($${i * 2 + 1}, $${i * 2 + 2}::date)`;
    });
    const result = await pool.query(
      `SELECT station_id, date FROM measurements WHERE (station_id, date) IN (VALUES ${placeholders.join(',')})`,
      values,
    );
    for (const row of result.rows) {
      const iso = row.date instanceof Date ? row.date.toISOString().slice(0, 10) : String(row.date).slice(0, 10);
      existing.add(`${row.station_id}|${iso}`);
    }
  }
  for (const [station, date] of keys) {
    if (existing.has(`${station}|${date}`)) willUpdate += 1;
    else willInsert += 1;
  }
  return { duplicatesInFile, willInsert, willUpdate };
}

function preview(stage) {
  const columns = FIELD_SPECS.map((s) => ({ key: s.key, label: s.label }));
  const problem = new Set(stage.problemRows);
  const rows = [];
  for (let i = 0; i < stage.rows.length && rows.length < 10; i += 1) {
    if (problem.has(i)) continue;
    const cells = {};
    for (const s of FIELD_SPECS) cells[s.key] = String(stage.rows[i][stage.headerMap[s.key]]).trim();
    rows.push({ row: i + 1, cells });
  }
  return { columns, rows };
}

export async function buildReport(stage) {
  const { blanks, invalid } = scan(stage);
  const plan = await planWrites(stage);
  const problemRowCount = stage.problemRows.length;
  return {
    token: stage.token,
    filename: stage.filename,
    rowCount: stage.rows.length,
    columns: {
      recognized: stage.recognized,
      unrecognized: stage.unrecognized,
      missing: [],
    },
    blanks,
    invalid,
    problemRowCount,
    duplicatesInFile: plan.duplicatesInFile,
    willInsert: plan.willInsert,
    willUpdate: plan.willUpdate,
    preview: preview(stage),
  };
}

/* ----------------------------------------------------------------- lifecycle */

/** Parse a CSV and stage it. Throws IngestError for files that cannot be used at all. */
export async function stageUpload(text, filename) {
  const parsed = Papa.parse(text.replace(/\r\n?/g, '\n'), { header: true, skipEmptyLines: 'greedy', newline: '\n' });
  const fields = parsed.meta.fields || [];
  if (fields.length === 0 || parsed.data.length === 0) throw new IngestError('The CSV appears to be empty.');

  const present = new Set(fields.map(normalizeHeader));
  const missing = FIELD_SPECS.filter((s) => !present.has(normalizeHeader(s.column))).map((s) => s.column);
  const unrecognized = fields.filter((f) => !KNOWN.has(normalizeHeader(f))).map((f) => (f.trim() === '' ? '(blank header)' : f));
  const recognized = fields.filter((f) => KNOWN.has(normalizeHeader(f)));

  if (missing.length > 0) {
    // Cannot be repaired in the browser: report it without holding the file.
    return {
      token: null,
      filename,
      rowCount: parsed.data.length,
      columns: { recognized, unrecognized, missing },
      blanks: { cellCount: 0, rowCount: 0, byColumn: [] },
      invalid: { cellCount: 0, rowCount: 0, byColumn: [] },
      problemRowCount: 0,
      duplicatesInFile: 0,
      willInsert: 0,
      willUpdate: 0,
      preview: { columns: [], rows: [] },
    };
  }

  prune();
  const stage = {
    token: crypto.randomUUID(),
    filename,
    rows: parsed.data,
    headerMap: resolveHeaders(fields),
    recognized,
    unrecognized,
    problemRows: [],
    touched: Date.now(),
  };
  stages.set(stage.token, stage);
  return await buildReport(stage);
}

/** Rows with problems, with just the columns the editor needs. */
export function problemPage(stage, offset = 0, limit = 50) {
  if (stage.problemRows.length === 0) scan(stage);
  const keys = new Set(IDENTITY_KEYS);
  const issueKeys = new Set();
  for (const index of stage.problemRows) {
    const issues = rowIssues(stage, stage.rows[index]) || {};
    for (const key of Object.keys(issues)) issueKeys.add(key);
  }
  for (const key of issueKeys) keys.add(key);
  const columns = FIELD_SPECS.filter((s) => keys.has(s.key)).map((s) => ({
    key: s.key,
    label: s.label,
    type: s.type,
    identity: IDENTITY_KEYS.includes(s.key) && !issueKeys.has(s.key),
  }));
  const slice = stage.problemRows.slice(offset, offset + limit);
  return {
    total: stage.problemRows.length,
    offset,
    columns,
    rows: slice.map((index) => {
      const row = stage.rows[index];
      const issues = rowIssues(stage, row) || {};
      const cells = {};
      for (const s of FIELD_SPECS) if (keys.has(s.key)) cells[s.key] = row[stage.headerMap[s.key]] ?? '';
      return { row: index + 1, cells, issues };
    }),
  };
}

/** Apply manual edits ({ row (1-based), key, value }) and bulk fills ({ key, value } for blank cells). */
export async function applyEdits(stage, { edits = [], fills = [] }) {
  for (const edit of edits) {
    const spec = SPEC_BY_KEY[edit.key];
    const row = stage.rows[Number(edit.row) - 1];
    if (!spec || !row) continue;
    row[stage.headerMap[spec.key]] = String(edit.value ?? '');
  }
  for (const fill of fills) {
    const spec = SPEC_BY_KEY[fill.key];
    if (!spec || isBlank(fill.value)) continue;
    const column = stage.headerMap[spec.key];
    for (const row of stage.rows) if (isBlank(row[column])) row[column] = String(fill.value);
  }
  return await buildReport(stage);
}

export async function commitStage(stage, { removeUnknownColumns = false, skipProblemRows = false } = {}) {
  scan(stage);
  if (stage.unrecognized.length > 0 && !removeUnknownColumns) {
    throw new IngestError('Unrecognized columns must be removed before continuing.', { code: 'unrecognized-columns' });
  }
  if (stage.problemRows.length > 0 && !skipProblemRows) {
    throw new IngestError(
      `${stage.problemRows.length.toLocaleString()} row${stage.problemRows.length === 1 ? ' still has' : 's still have'} blank or invalid values.`,
      { code: 'problem-rows' },
    );
  }

  const problem = new Set(stage.problemRows);
  const skipped = Object.fromEntries(SKIP_REASONS.map((reason) => [reason, 0]));
  skipped['blank or invalid values'] = problem.size;
  const seen = new Set();
  const clean = [];
  stage.rows.forEach((row, index) => {
    if (problem.has(index)) return;
    const result = cleanRow(row, stage.headerMap);
    if (result.reason) {
      skipped[result.reason] += 1;
      return;
    }
    const key = `${result.record.stationId}|${result.record.date}`;
    if (seen.has(key)) {
      skipped['duplicate station/date'] += 1;
      return;
    }
    seen.add(key);
    clean.push(result.record);
  });

  const result = await storeRecords(clean, { filename: stage.filename, received: stage.rows.length, skipped });
  discardStage(stage.token);
  return { ...result, removedColumns: removeUnknownColumns ? stage.unrecognized : [] };
}
