import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { initDb, pool } from './db.js';
import { getDataset, getRecords, loadStore } from './store.js';
import { filtered } from './query.js';
import { IngestError } from './ingest.js';
import { seedIfEmpty } from './seed.js';
import {
  applyEdits,
  commitStage,
  discardStage,
  getStage,
  problemPage,
  stageUpload,
  buildReport,
} from './uploads.js';
import {
  breakdown,
  compare,
  counts,
  correlationMatrix,
  distribution,
  insights,
  mapData,
  overview,
  queryRecords,
  scatter,
  summaryStats,
  tableColumns,
  timeseries,
  toTableRow,
  yearMonthHeatmap,
} from './analytics.js';

const PORT = Number(process.env.PORT) || 3001;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(root, 'dist');

const app = express();
const allowedOrigins = (process.env.WEB_ORIGIN || '').split(',').map((origin) => origin.trim()).filter(Boolean);
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && (allowedOrigins.includes('*') || allowedOrigins.includes(origin))) {
    res.setHeader('Access-Control-Allow-Origin', allowedOrigins.includes('*') ? '*' : origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  }
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});
app.use(express.json({ limit: '20mb' }));

const api = express.Router();
api.get('/health', (_req, res) => res.json({ ok: true }));
const asyncRoute = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);

/** Whole stored dataset: summary, filter options and recent upload history. */
api.get('/dataset', (_req, res) => res.json(getDataset()));

/* ---- analytics: every endpoint takes { filters, ...params } --------------- */

const analytic = (path, fn) =>
  api.post(path, (req, res) => {
    const { filters, ...params } = req.body || {};
    res.json(fn(filtered(filters), params));
  });

analytic('/overview', (records) => ({
  ...overview(records),
  monthly: timeseries(records, { metric: 'aqi', granularity: 'month' }),
  continents: compare(records, { dimension: 'continent', metric: 'aqi', limit: 8 }),
  cities: compare(records, { dimension: 'city', metric: 'aqi', limit: 8 }),
}));
analytic('/count', (records) => ({ count: records.length, total: getRecords().length }));
analytic('/counts', counts);
analytic('/summary', summaryStats);
analytic('/timeseries', timeseries);
analytic('/breakdown', breakdown);
analytic('/compare', compare);
analytic('/distribution', distribution);
analytic('/heatmap', yearMonthHeatmap);
analytic('/correlations', (records) => correlationMatrix(records));
analytic('/scatter', scatter);
analytic('/insights', (records) => ({ items: insights(records), count: records.length }));
analytic('/map', mapData);
analytic('/records', queryRecords);

/** CSV export of the filtered records (GET so the browser can stream a download). */
api.get('/export', (req, res) => {
  let filters = {};
  try {
    filters = JSON.parse(String(req.query.filters || '{}'));
  } catch {
    /* fall back to no filters */
  }
  const records = filtered(filters);
  const columns = [...tableColumns(), 'category'];
  const quote = (v) => {
    if (v == null) return '';
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="air-quality-export.csv"');
  res.write(`${columns.join(',')}\n`);
  for (let i = 0; i < records.length; i += 2000) {
    const chunk = records.slice(i, i + 2000).map((r) => {
      const row = toTableRow(r);
      return columns.map((c) => quote(row[c])).join(',');
    });
    res.write(`${chunk.join('\n')}\n`);
  }
  res.end();
});

/* ---- staged uploads -------------------------------------------------------- */

api.post('/uploads', express.text({ type: ['text/csv', 'text/plain'], limit: '200mb' }), asyncRoute(async (req, res) => {
  if (typeof req.body !== 'string' || req.body.trim() === '') throw new IngestError('No CSV content was received.');
  const filename = String(req.query.filename || 'upload.csv').slice(0, 200);
  res.json(await stageUpload(req.body, filename));
}));
api.get('/uploads/:token', asyncRoute(async (req, res) => res.json(await buildReport(getStage(req.params.token)))));
api.get('/uploads/:token/problems', (req, res) => {
  const offset = Math.max(0, Number(req.query.offset) || 0);
  const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
  res.json(problemPage(getStage(req.params.token), offset, limit));
});
api.post('/uploads/:token/edits', asyncRoute(async (req, res) => res.json(await applyEdits(getStage(req.params.token), req.body || {}))));
api.post('/uploads/:token/commit', asyncRoute(async (req, res) => {
  const result = await commitStage(getStage(req.params.token), req.body || {});
  res.json({ ingest: result, dataset: getDataset() });
}));
api.delete('/uploads/:token', (req, res) => {
  discardStage(req.params.token);
  res.json({ ok: true });
});

api.use((_req, res) => res.status(404).json({ error: 'Not found' }));
app.use('/api', api);

// Serve the production build when it exists (npm run build && npm start).
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (_req, res) => res.sendFile(path.join(distDir, 'index.html')));
}

// eslint-disable-next-line no-unused-vars
app.use((error, _req, res, _next) => {
  const isIngest = error instanceof IngestError;
  if (!isIngest) console.error(error);
  res.status(isIngest ? error.status : 500).json({
    error: isIngest ? error.message : 'Something went wrong on the server.',
    ...(isIngest ? error.details : {}),
  });
});

async function start() {
  await initDb();
  await seedIfEmpty();
  await loadStore();
  app.listen(PORT, () => console.log(`[api] listening on http://localhost:${PORT} (Supabase PostgreSQL)`));
}

start().catch(async (error) => {
  console.error('[api] failed to start:', error);
  await pool.end();
  process.exitCode = 1;
});
