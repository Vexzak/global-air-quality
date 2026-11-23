import { applyFilters, normalizeFilters } from '../src/utils/aggregations.js';
import { getRecords, getVersion } from './store.js';

/**
 * Several endpoints are hit at once with the same filters (one per chart), so the
 * filtered record list is memoised for the most recent filter combinations.
 */
const MAX_ENTRIES = 8;
let cacheVersion = -1;
const cache = new Map();

export function filtered(filters) {
  const version = getVersion();
  if (version !== cacheVersion) {
    cache.clear();
    cacheVersion = version;
  }
  const normalized = normalizeFilters(filters);
  const key = JSON.stringify(normalized);
  const hit = cache.get(key);
  if (hit) {
    cache.delete(key);
    cache.set(key, hit);
    return hit;
  }
  const result = applyFilters(getRecords(), normalized);
  cache.set(key, result);
  if (cache.size > MAX_ENTRIES) cache.delete(cache.keys().next().value);
  return result;
}
