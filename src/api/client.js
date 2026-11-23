/** Thin client for the backend API (proxied to :3001 in dev, same origin in production). */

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
    return new Error('Cannot reach the server. Make sure the API is running (npm run dev).');
  }
  return error;
}

async function call(url, options) {
  try {
    return await parse(await fetch(url, options));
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
  return call(`/api${path}`, json(body, { signal }));
}

export const getDataset = () => call('/api/dataset');

/* ---- staged uploads -------------------------------------------------------- */

export const stageUpload = (file) =>
  call(`/api/uploads?filename=${encodeURIComponent(file.name)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'text/csv' },
    body: file,
  });
export const getProblems = (token, offset = 0, limit = 50) => call(`/api/uploads/${token}/problems?offset=${offset}&limit=${limit}`);
export const saveEdits = (token, payload) => call(`/api/uploads/${token}/edits`, json(payload));
export const commitUpload = (token, options) => call(`/api/uploads/${token}/commit`, json(options));
export const cancelUpload = (token) => call(`/api/uploads/${token}`, { method: 'DELETE' }).catch(() => null);

/** Download URL for the filtered records as CSV. */
export const exportUrl = (filters) => `/api/export?filters=${encodeURIComponent(JSON.stringify(filters || {}))}`;
