import { createClient } from 'npm:@supabase/supabase-js@2';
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
  summaryStats,
  tableColumns,
  timeseries,
  toTableRow,
  yearMonthHeatmap,
  scatter,
} from '../../../server/analytics.js';
import { applyFilters, computeDatasetSummary, computeFilterOptions } from '../../../src/utils/aggregations.js';
import {
  applyEdits,
  buildReport,
  commitStage,
  discardStage,
  getStage,
  IngestError,
  problemPage,
  stageUpload,
} from './uploads.js';

const supabaseUrl = Deno.env.get('SUPABASE_URL');
const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
if (!supabaseUrl || !serviceRoleKey) {
  throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.');
}

const db = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});
type MeasurementRecord = Record<string, unknown>;
type MeasurementPageRow = MeasurementRecord & { date: string; stationId: string };
type ApiFilters = {
  startDate: string;
  endDate: string;
  continent: string;
  country: string;
  city: string;
  stationId: string;
  minAqi: string;
  maxAqi: string;
  categories: string[];
};
type AnalyticsHandler = (records: MeasurementRecord[], params: Record<string, unknown>) => unknown | Promise<unknown>;
const RECORD_CACHE_TTL_MS = 60_000;
const MEASUREMENT_PAGE_SIZE = 5000;
const recordCache = new Map<string, { records: MeasurementRecord[]; createdAt: number }>();
const pendingRecords = new Map<string, Promise<MeasurementRecord[]>>();
let activeCacheKey = '';
const allowedOrigins = (Deno.env.get('WEB_ORIGIN') || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

function corsHeaders(origin: string): Record<string, string> {
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, apikey, x-client-info',
    'Access-Control-Max-Age': '86400',
  };
  if (origin && (allowedOrigins.includes('*') || allowedOrigins.includes(origin))) {
    headers['Access-Control-Allow-Origin'] = allowedOrigins.includes('*') ? '*' : origin;
    if (!allowedOrigins.includes('*')) headers.Vary = 'Origin';
  }
  return headers;
}

function jsonResponse(body: unknown, status: number, headers: Record<string, string>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8' },
  });
}

function routePath(url: URL): string {
  const prefix = '/functions/v1/api';
  const index = url.pathname.indexOf(prefix);
  if (index >= 0) return url.pathname.slice(index + prefix.length) || '/';
  return url.pathname.startsWith('/api/') ? url.pathname.slice(4) : url.pathname;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isMeasurementPageRow(value: unknown): value is MeasurementPageRow {
  return isRecord(value) && typeof value.date === 'string' && typeof value.stationId === 'string';
}

async function readJson(request: Request): Promise<Record<string, unknown>> {
  let value: unknown;
  try {
    value = await request.json();
  } catch {
    throw new IngestError('Request body must be valid JSON.');
  }
  return isRecord(value) ? value : {};
}

function apiFilters(filters: unknown): ApiFilters {
  const input = isRecord(filters) ? filters : {};
  const date = (value: unknown) => {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return '';
    const parsed = Date.parse(`${value}T00:00:00Z`);
    return Number.isFinite(parsed) && new Date(parsed).toISOString().slice(0, 10) === value ? value : '';
  };
  const text = (value: unknown) => (typeof value === 'string' ? value : '');
  const number = (value: unknown) => {
    if (value == null || value === '') return '';
    const parsed = Number(value);
    return Number.isFinite(parsed) ? String(parsed) : '';
  };
  return {
    startDate: date(input.startDate),
    endDate: date(input.endDate),
    continent: text(input.continent),
    country: text(input.country),
    city: text(input.city),
    stationId: text(input.stationId),
    minAqi: number(input.minAqi),
    maxAqi: number(input.maxAqi),
    categories: Array.isArray(input.categories)
      ? input.categories.filter((category): category is string => typeof category === 'string')
      : [],
  };
}

async function getFilteredRecords(filters: unknown): Promise<MeasurementRecord[]> {
  const normalized = apiFilters(filters);
  const key = JSON.stringify(normalized);
  const cached = recordCache.get(key);
  if (cached && Date.now() - cached.createdAt < RECORD_CACHE_TTL_MS) return cached.records;
  const pending = pendingRecords.get(key);
  if (pending) return pending;

  activeCacheKey = key;
  recordCache.clear();
  const loading = (async () => {
    const rows: MeasurementPageRow[] = [];
    let afterDate = '0001-01-01';
    let afterStationId = '';
    while (true) {
      const { data, error } = await db.rpc('api_filtered_measurement_page_json', {
        p_filters: normalized,
        p_after_date: afterDate,
        p_after_station_id: afterStationId,
        p_page_size: MEASUREMENT_PAGE_SIZE,
      });
      if (error) throw error;
      const pageData: unknown[] = Array.isArray(data) ? data : [];
      const page: MeasurementPageRow[] = [];
      for (const row of pageData) {
        if (!isMeasurementPageRow(row)) throw new Error('The database returned an invalid measurement page.');
        page.push(row);
      }
      rows.push(...page);
      if (page.length < MEASUREMENT_PAGE_SIZE) break;

      const last = page[page.length - 1];
      if (last.date === afterDate && last.stationId === afterStationId) {
        throw new Error('The measurement page cursor did not advance.');
      }
      afterDate = last.date;
      afterStationId = last.stationId;
    }

    const records = normalized.categories.length > 0
      ? applyFilters(rows, { categories: normalized.categories })
      : rows;
    if (activeCacheKey === key) recordCache.set(key, { records, createdAt: Date.now() });
    return records;
  })();
  pendingRecords.set(key, loading);
  try {
    return await loading;
  } finally {
    pendingRecords.delete(key);
  }
}

async function datasetResponse() {
  const [records, uploadResult] = await Promise.all([
    getFilteredRecords({}),
    db.from('uploads')
      .select('id,filename,uploaded_at,rows_received,rows_inserted,rows_updated,rows_skipped,skipped_detail')
      .order('id', { ascending: false })
      .limit(20),
  ]);
  if (uploadResult.error) throw uploadResult.error;

  const tree: Record<string, Record<string, Set<string>>> = {};
  for (const record of records) {
    const continent = String(record.continent ?? '');
    const country = String(record.country ?? '');
    const city = String(record.city ?? '');
    const countries = (tree[continent] ||= {});
    const cities = (countries[country] ||= new Set());
    cities.add(city);
  }
  const optionsTree: Record<string, Record<string, string[]>> = {};
  for (const [continent, countries] of Object.entries(tree)) {
    optionsTree[continent] = {};
    for (const [country, cities] of Object.entries(countries)) {
      optionsTree[continent][country] = [...cities].sort((a, b) => a.localeCompare(b));
    }
  }

  return {
    summary: computeDatasetSummary(records),
    options: { ...computeFilterOptions(records), tree: optionsTree },
    uploads: (uploadResult.data || []).map((upload) => ({
      id: Number(upload.id),
      filename: upload.filename,
      uploadedAt: upload.uploaded_at,
      received: upload.rows_received,
      inserted: upload.rows_inserted,
      updated: upload.rows_updated,
      skipped: upload.rows_skipped,
      skippedDetail: upload.skipped_detail || {},
    })),
  };
}

async function countAllRecords() {
  const { count, error } = await db.from('measurements').select('id', { count: 'exact', head: true });
  if (error) throw error;
  return count || 0;
}

function exportCsv(records: MeasurementRecord[]): ReadableStream<Uint8Array> {
  const columns = [...tableColumns(), 'category'];
  const quote = (value: unknown) => {
    if (value == null) return '';
    const text = String(value);
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const encoder = new TextEncoder();
  let index = 0;
  return new ReadableStream({
    pull(controller) {
      if (index === 0) {
        controller.enqueue(encoder.encode(`${columns.join(',')}\n`));
        index += 1;
        return;
      }
      if (index > records.length) {
        controller.close();
        return;
      }
      const start = index - 1;
      const end = Math.min(start + 2000, records.length);
      const chunk = records.slice(start, end).map((record) => {
        const row = toTableRow(record);
        return columns.map((column) => quote(column === 'category' ? row.category : record[column])).join(',');
      });
      index = end + 1;
      controller.enqueue(encoder.encode(`${chunk.join('\n')}\n`));
    },
  });
}

async function handle(request: Request) {
  const url = new URL(request.url);
  const path = routePath(url);
  const origin = request.headers.get('origin') || '';
  const headers = corsHeaders(origin);

  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (origin && allowedOrigins.length > 0 && !allowedOrigins.includes('*') && !allowedOrigins.includes(origin)) {
    return jsonResponse({ error: 'Origin is not allowed.' }, 403, headers);
  }

  if (request.method === 'GET' && path === '/health') {
    return jsonResponse({ ok: true }, 200, headers);
  }
  if (request.method === 'GET' && path === '/dataset') {
    return jsonResponse(await datasetResponse(), 200, headers);
  }

  if (request.method === 'GET' && path === '/export') {
    let filters = {};
    try {
      filters = JSON.parse(url.searchParams.get('filters') || '{}');
    } catch {
      filters = {};
    }
    const records = await getFilteredRecords(filters);
    return new Response(exportCsv(records), {
      status: 200,
      headers: {
        ...headers,
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="air-quality-export.csv"',
      },
    });
  }

  if (request.method === 'POST' && path === '/uploads') {
    const contentType = request.headers.get('content-type') || '';
    if (!contentType.includes('text/csv') && !contentType.includes('text/plain')) {
      throw new IngestError('Upload the CSV as text/csv.');
    }
    const text = await request.text();
    if (!text.trim()) throw new IngestError('No CSV content was received.');
    const filename = (url.searchParams.get('filename') || 'upload.csv').slice(0, 200);
    return jsonResponse(await stageUpload(db, text, filename), 200, headers);
  }

  const uploadMatch = path.match(/^\/uploads\/([^/]+)(?:\/(problems|edits|commit))?$/);
  if (uploadMatch) {
    const [, token, action] = uploadMatch;
    if (request.method === 'DELETE' && !action) {
      await discardStage(db, token);
      return jsonResponse({ ok: true }, 200, headers);
    }

    const stage = await getStage(db, token);
    if (request.method === 'GET' && !action) {
      return jsonResponse(await buildReport(db, stage), 200, headers);
    }
    if (request.method === 'GET' && action === 'problems') {
      const offset = Math.max(0, Number(url.searchParams.get('offset')) || 0);
      const limit = Math.min(200, Math.max(1, Number(url.searchParams.get('limit')) || 50));
      return jsonResponse(problemPage(stage, offset, limit), 200, headers);
    }
    if (request.method === 'POST' && action === 'edits') {
      return jsonResponse(await applyEdits(db, stage, await readJson(request)), 200, headers);
    }
    if (request.method === 'POST' && action === 'commit') {
      const result = await commitStage(db, stage, await readJson(request));
      recordCache.clear();
      return jsonResponse({ ingest: result, dataset: await datasetResponse() }, 200, headers);
    }
  }

  const analytics: Record<string, AnalyticsHandler> = {
    '/overview': async (records) => ({
      ...overview(records),
      monthly: timeseries(records, { metric: 'aqi', granularity: 'month' }),
      continents: compare(records, { dimension: 'continent', metric: 'aqi', limit: 8 }),
      cities: compare(records, { dimension: 'city', metric: 'aqi', limit: 8 }),
    }),
    '/count': async (records) => ({ count: records.length, total: await countAllRecords() }),
    '/counts': counts,
    '/summary': summaryStats,
    '/timeseries': timeseries,
    '/breakdown': breakdown,
    '/compare': compare,
    '/distribution': distribution,
    '/heatmap': yearMonthHeatmap,
    '/correlations': async (records) => correlationMatrix(records),
    '/scatter': scatter,
    '/insights': async (records) => ({ items: insights(records), count: records.length }),
    '/map': mapData,
    '/records': queryRecords,
  };

  if (request.method === 'POST' && analytics[path]) {
    const bodyObject = await readJson(request);
    const { filters, ...params } = bodyObject;
    const records = await getFilteredRecords(filters);
    return jsonResponse(await analytics[path](records, params), 200, headers);
  }

  return jsonResponse({ error: 'Not found' }, 404, headers);
}

Deno.serve(async (request) => {
  const origin = request.headers.get('origin') || '';
  const headers = corsHeaders(origin);
  try {
    return await handle(request);
  } catch (error) {
    const isIngest = error instanceof IngestError;
    if (!isIngest) console.error(error);
    return jsonResponse({
      error: isIngest ? error.message : 'Something went wrong on the server.',
      ...(isIngest ? error.details : {}),
    }, isIngest ? error.status : 500, headers);
  }
});
