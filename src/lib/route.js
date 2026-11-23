import { useSyncExternalStore } from 'react';

export const TABS = [
  { id: 'overview', label: 'Overview', description: 'Key figures and the most important charts' },
  { id: 'analytics', label: 'Analytics', description: 'Trends, comparisons, distributions and statistics' },
  { id: 'charts', label: 'Charts', description: 'Pick any columns and get a fitting chart' },
  { id: 'map', label: 'Map', description: 'Where the measurements were taken' },
  { id: 'table', label: 'Data Table', description: 'Browse, search and export the records' },
  { id: 'upload', label: 'Upload', description: 'Validate and add new CSV data' },
  { id: 'glossary', label: 'Glossary', description: 'Plain-language meanings of the terms, units and columns' },
];

const EVENT = 'aq-route';

function parse(hash) {
  const raw = (hash || '').replace(/^#\/?/, '');
  const [path, query = ''] = raw.split('?');
  const tab = TABS.some((t) => t.id === path) ? path : 'overview';
  return { tab, query };
}

let snapshotKey = null;
let snapshotValue = null;
function snapshot() {
  const key = window.location.hash;
  if (key !== snapshotKey) {
    snapshotKey = key;
    snapshotValue = parse(key);
  }
  return snapshotValue;
}
function subscribe(callback) {
  window.addEventListener('hashchange', callback);
  window.addEventListener(EVENT, callback);
  return () => {
    window.removeEventListener('hashchange', callback);
    window.removeEventListener(EVENT, callback);
  };
}

export function useRoute() {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

/** Write the route. `replace` avoids a history entry per filter click. */
export function setRoute({ tab, query }, { replace = false } = {}) {
  const current = parse(window.location.hash);
  const nextTab = tab ?? current.tab;
  const nextQuery = query ?? current.query;
  const hash = `#/${nextTab}${nextQuery ? `?${nextQuery}` : ''}`;
  if (hash === window.location.hash) return;
  if (replace) {
    window.history.replaceState(null, '', hash);
    window.dispatchEvent(new Event(EVENT));
  } else {
    window.location.hash = hash;
  }
}
