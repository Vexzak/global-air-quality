/** Thin client for the local Node API or the deployed Supabase Edge Function. */

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '';
const apiUrl = (path) => `${API_BASE}/api${path}`;

async function fetchApi(url, options = {}) {
  const headers = new Headers(options.headers || {});
  if (SUPABASE_KEY) headers.set('apikey', SUPABASE_KEY);
  return fetch(url, { ...options, headers });
}

async function parse(response) {
  let body = null;
  try {
    body = await response.json();
  } catch {
    /* non-JSON error body */
  }
  if (!response.ok) {
    const error = new Error(body?.error || `Request failed (${response.status}).`);
    error.details = body;
    error.status = response.status;
    throw error;
  }
  return body;
}

function network(error) {
  if (error?.name === 'AbortError') return error;
  if (error instanceof TypeError) {
    return new Error('Cannot reach the API. Check its URL and make sure the API is deployed (locally, run npm run dev).');
  }
  return error;
}

async function call(url, options) {
  try {
    return await parse(await fetchApi(url, options));
  } catch (error) {
    throw network(error);
  }
}

const json = (body, extra = {}) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body || {}),
  ...extra,
});

/** POST an analytics request, e.g. post('/overview', { filters }). */
export function post(path, body, signal) {
  return call(apiUrl(path), json(body, { signal }));
}

export const getDataset = () => call(apiUrl('/dataset'));

/* ---- staged uploads -------------------------------------------------------- */

export const stageUpload = (file) =>
  call(`${apiUrl('/uploads')}?filename=${encodeURIComponent(file.name)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'text/csv' },
    body: file,
  });
export const getProblems = (token, offset = 0, limit = 50) => call(apiUrl(`/uploads/${token}/problems?offset=${offset}&limit=${limit}`));
export const saveEdits = (token, payload) => call(apiUrl(`/uploads/${token}/edits`), json(payload));
export const commitUpload = (token, options) => call(apiUrl(`/uploads/${token}/commit`), json(options));
export const cancelUpload = (token) => call(apiUrl(`/uploads/${token}`), { method: 'DELETE' }).catch(() => null);

/** Download the filtered records as CSV, including the Supabase API key header when configured. */
export async function downloadExport(filters) {
  try {
    const response = await fetchApi(`${apiUrl('/export')}?filters=${encodeURIComponent(JSON.stringify(filters || {}))}`);
    if (!response.ok) {
      await parse(response);
      return;
    }
    const url = URL.createObjectURL(await response.blob());
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'air-quality-export.csv';
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (error) {
    throw network(error);
  }
}
