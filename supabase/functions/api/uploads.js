import Papa from 'npm:papaparse@5.4.1';
import { COLUMN_NAMES, FIELD_SPECS, OPTIONAL_COLUMN_NAMES } from '../../../src/config/datasetConfig.js';
import { cleanRow, normalizeHeader, resolveHeaders, toDateISO, toNumber } from '../../../src/utils/validation.js';

const TTL_MS = 30 * 60 * 1000;
const MAX_STAGES = 3;
const IDENTITY_KEYS = ['date', 'city', 'stationId'];
const KNOWN = new Set([...Object.values(COLUMN_NAMES), ...Object.values(OPTIONAL_COLUMN_NAMES)].map(normalizeHeader));
const SPEC_BY_KEY = Object.fromEntries(FIELD_SPECS.map((spec) => [spec.key, spec]));
const SKIP_REASONS = ['invalid date', 'invalid coordinates', 'AQI out of range', 'no valid numeric values', 'duplicate station/date'];

export class IngestError extends Error {
  constructor(message, details = {}, status = 400) {
    super(message);
    this.details = details;
    this.status = status;
  }
}

function assertNoError(error) {
  if (error) throw error;
}

async function saveStage(db, stage, includeRows = false) {
  const payload = {
    problem_rows: stage.problemRows,
    touched_at: new Date().toISOString(),
  };
  if (includeRows) payload.rows = stage.rows;
  const { error } = await db.from('api_upload_stages').update(payload).eq('token', stage.token);
  assertNoError(error);
}

async function pruneStages(db) {
  const cutoff = new Date(Date.now() - TTL_MS).toISOString();
  const expired = await db.from('api_upload_stages').delete().lt('touched_at', cutoff);
  assertNoError(expired.error);

  const { data, error } = await db
    .from('api_upload_stages')
    .select('token')
    .order('touched_at', { ascending: true });
  assertNoError(error);

  const removeCount = Math.max(0, (data?.length || 0) - MAX_STAGES + 1);
  if (removeCount > 0) {
    const tokens = data.slice(0, removeCount).map((stage) => stage.token);
    const removed = await db.from('api_upload_stages').delete().in('token', tokens);
    assertNoError(removed.error);
  }
}

export async function getStage(db, token) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(token)) {
    throw new IngestError('This upload session has expired. Please upload the file again.', { code: 'expired' }, 410);
  }
  const { data, error } = await db.from('api_upload_stages').select('*').eq('token', token).maybeSingle();
  assertNoError(error);
  if (!data || Date.now() - new Date(data.touched_at).getTime() > TTL_MS) {
    if (data) {
      const removed = await db.from('api_upload_stages').delete().eq('token', token);
      assertNoError(removed.error);
    }
    throw new IngestError('This upload session has expired. Please upload the file again.', { code: 'expired' }, 410);
  }

  const stage = {
    token: data.token,
    filename: data.filename,
    rows: data.rows,
    headerMap: data.header_map,
    recognized: data.recognized,
    unrecognized: data.unrecognized,
    problemRows: data.problem_rows || [],
  };
  const touched = await db
    .from('api_upload_stages')
    .update({ touched_at: new Date().toISOString() })
    .eq('token', token);
  assertNoError(touched.error);
  return stage;
}

export async function discardStage(db, token) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(token)) return;
  const { error } = await db.from('api_upload_stages').delete().eq('token', token);
  assertNoError(error);
}

const isBlank = (value) => value == null || String(value).trim() === '';

function inspectCell(spec, raw) {
  if (isBlank(raw)) return spec.required ? { type: 'blank', reason: 'Value is blank' } : null;
  if (spec.type === 'date') {
    return toDateISO(raw) ? null : { type: 'invalid', reason: 'Not a valid date (use YYYY-MM-DD)' };
  }
  if (spec.type === 'number') {
    const number = toNumber(raw);
    if (!Number.isFinite(number)) return { type: 'invalid', reason: 'Not a number' };
    if (spec.min != null && number < spec.min) return { type: 'invalid', reason: `Below the minimum of ${spec.min}` };
    if (spec.max != null && number > spec.max) return { type: 'invalid', reason: `Above the maximum of ${spec.max}` };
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
        const entry = invalid.get(key) || {
          count: 0,
          reason: issue.reason,
          example: String(row[stage.headerMap[key]]).slice(0, 40),
        };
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
      cellCount: [...blank.values()].reduce((sum, count) => sum + count, 0),
      rowCount: blankRows.size,
      byColumn: [...blank.entries()]
        .map(([key, count]) => ({ ...label(key), count }))
        .sort((a, b) => b.count - a.count),
    },
    invalid: {
      cellCount: [...invalid.values()].reduce((sum, entry) => sum + entry.count, 0),
      rowCount: invalidRows.size,
      byColumn: [...invalid.entries()]
        .map(([key, entry]) => ({ ...label(key), ...entry }))
        .sort((a, b) => b.count - a.count),
    },
  };
}

async function planWrites(db, stage) {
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
    const batch = keys.slice(offset, offset + 500).map(([station_id, date]) => ({ station_id, date }));
    const { data, error } = await db.rpc('api_existing_measurement_keys', { p_keys: batch });
    assertNoError(error);
    for (const row of data || []) existing.add(`${row.station_id}|${row.date}`);
  }

  for (const [station, date] of keys) {
    if (existing.has(`${station}|${date}`)) willUpdate += 1;
    else willInsert += 1;
  }
  return { duplicatesInFile, willInsert, willUpdate };
}

function preview(stage) {
  const columns = FIELD_SPECS.map((spec) => ({ key: spec.key, label: spec.label }));
  const problem = new Set(stage.problemRows);
  const rows = [];
  for (let i = 0; i < stage.rows.length && rows.length < 10; i += 1) {
    if (problem.has(i)) continue;
    const cells = {};
    for (const spec of FIELD_SPECS) cells[spec.key] = String(stage.rows[i][stage.headerMap[spec.key]]).trim();
    rows.push({ row: i + 1, cells });
  }
  return { columns, rows };
}

export async function buildReport(db, stage, persistRows = false) {
  const { blanks, invalid } = scan(stage);
  const plan = await planWrites(db, stage);
  await saveStage(db, stage, persistRows);
  return {
    token: stage.token,
    filename: stage.filename,
    rowCount: stage.rows.length,
    columns: { recognized: stage.recognized, unrecognized: stage.unrecognized, missing: [] },
    blanks,
    invalid,
    problemRowCount: stage.problemRows.length,
    duplicatesInFile: plan.duplicatesInFile,
    willInsert: plan.willInsert,
    willUpdate: plan.willUpdate,
    preview: preview(stage),
  };
}

export async function stageUpload(db, text, filename) {
  const parsed = Papa.parse(text.replace(/\r\n?/g, '\n'), {
    header: true,
    skipEmptyLines: 'greedy',
    newline: '\n',
  });
  const fields = parsed.meta.fields || [];
  if (fields.length === 0 || parsed.data.length === 0) throw new IngestError('The CSV appears to be empty.');

  const present = new Set(fields.map(normalizeHeader));
  const missing = FIELD_SPECS
    .filter((spec) => !present.has(normalizeHeader(spec.column)))
    .map((spec) => spec.column);
  const unrecognized = fields.filter((field) => !KNOWN.has(normalizeHeader(field)))
    .map((field) => (field.trim() === '' ? '(blank header)' : field));
  const recognized = fields.filter((field) => KNOWN.has(normalizeHeader(field)));

  if (missing.length > 0) {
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

  await pruneStages(db);
  const stage = {
    token: crypto.randomUUID(),
    filename,
    rows: parsed.data,
    headerMap: resolveHeaders(fields),
    recognized,
    unrecognized,
    problemRows: [],
  };
  const { error } = await db.from('api_upload_stages').insert({
    token: stage.token,
    filename: stage.filename,
    rows: stage.rows,
    header_map: stage.headerMap,
    recognized: stage.recognized,
    unrecognized: stage.unrecognized,
    problem_rows: stage.problemRows,
  });
  assertNoError(error);
  return await buildReport(db, stage);
}

export function problemPage(stage, offset = 0, limit = 50) {
  const keys = new Set(IDENTITY_KEYS);
  const issueKeys = new Set();
  for (const index of stage.problemRows) {
    const issues = rowIssues(stage, stage.rows[index]) || {};
    for (const key of Object.keys(issues)) issueKeys.add(key);
  }
  for (const key of issueKeys) keys.add(key);

  const columns = FIELD_SPECS.filter((spec) => keys.has(spec.key)).map((spec) => ({
    key: spec.key,
    label: spec.label,
    type: spec.type,
    identity: IDENTITY_KEYS.includes(spec.key) && !issueKeys.has(spec.key),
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
      for (const spec of FIELD_SPECS) {
        if (keys.has(spec.key)) cells[spec.key] = row[stage.headerMap[spec.key]] ?? '';
      }
      return { row: index + 1, cells, issues };
    }),
  };
}

export async function applyEdits(db, stage, { edits = [], fills = [] }) {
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
  return await buildReport(db, stage, true);
}

export async function commitStage(db, stage, { removeUnknownColumns = false, skipProblemRows = false } = {}) {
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
  const records = [];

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
    const { record } = result;
    records.push({
      date: record.date,
      city: record.city,
      country: record.country,
      continent: record.continent,
      station_id: record.stationId,
      latitude: record.latitude,
      longitude: record.longitude,
      so2: record.so2,
      no2: record.no2,
      o3: record.o3,
      co: record.co,
      pm25: record.pm25,
      pm10: record.pm10,
      aqi: record.aqi,
      temperature: record.temperature,
      humidity: record.humidity,
      wind_speed: record.windSpeed,
    });
  });

  const { data, error } = await db.rpc('api_commit_measurements', {
    p_filename: stage.filename,
    p_received: stage.rows.length,
    p_skipped: skipped,
    p_records: records,
  });
  assertNoError(error);
  await discardStage(db, stage.token);
  return { ...data, removedColumns: removeUnknownColumns ? stage.unrecognized : [] };
}
