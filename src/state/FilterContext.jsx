import React, { createContext, useCallback, useContext, useMemo } from 'react';
import { setRoute, useRoute } from '../lib/route.js';
import { useDataset } from './DatasetContext.jsx';

export const EMPTY_FILTERS = {
  startDate: '',
  endDate: '',
  continent: '',
  country: '',
  city: '',
  stationId: '',
  minAqi: '',
  maxAqi: '',
  categories: [],
};

/** filter key -> URL parameter. Filters live in the URL so a view can be shared. */
const PARAM = {
  startDate: 'start',
  endDate: 'end',
  continent: 'continent',
  country: 'country',
  city: 'city',
  stationId: 'station',
  minAqi: 'minAqi',
  maxAqi: 'maxAqi',
  categories: 'cat',
};

function fromQuery(query) {
  const params = new URLSearchParams(query);
  const out = { ...EMPTY_FILTERS, categories: [] };
  for (const [key, param] of Object.entries(PARAM)) {
    const raw = params.get(param);
    if (raw == null || raw === '') continue;
    out[key] = key === 'categories' ? raw.split(',').filter(Boolean) : raw;
  }
  return out;
}

function toQuery(filters) {
  const params = new URLSearchParams();
  for (const [key, param] of Object.entries(PARAM)) {
    const v = filters[key];
    if (Array.isArray(v) ? v.length > 0 : v !== '' && v != null) params.set(param, Array.isArray(v) ? v.join(',') : String(v));
  }
  return params.toString();
}

const FilterContext = createContext(null);

export function FilterProvider({ children }) {
  const { query } = useRoute();
  const { dataset, locate } = useDataset();
  const filters = useMemo(() => fromQuery(query), [query]);

  const setFilters = useCallback(
    (patch) => {
      const next = { ...filters, ...patch };
      const tree = dataset?.options?.tree || {};
      // Keep the location hierarchy consistent: continent > country > city.
      if (patch.city && !patch.country) {
        const where = locate(patch.city);
        if (where) {
          next.country = where.country;
          next.continent = where.continent;
        }
      }
      if (patch.country && !patch.continent) {
        for (const [continent, countries] of Object.entries(tree)) if (countries[patch.country]) next.continent = continent;
      }
      if ('continent' in patch && patch.continent !== filters.continent && !('country' in patch)) {
        if (next.country && !tree[next.continent]?.[next.country]) next.country = '';
      }
      if (('continent' in patch || 'country' in patch) && !('city' in patch)) {
        if (next.city && !(tree[next.continent]?.[next.country] || []).includes(next.city) && next.country) next.city = '';
        if (next.city && !next.country) next.city = '';
      }
      setRoute({ query: toQuery(next) }, { replace: true });
    },
    [filters, dataset, locate],
  );

  /** Click-to-filter helper: sets a value, or clears it when it is already set. */
  const toggle = useCallback(
    (key, value) => {
      if (key === 'categories') {
        const has = filters.categories.includes(value);
        setFilters({ categories: has ? filters.categories.filter((c) => c !== value) : [...filters.categories, value] });
      } else {
        setFilters({ [key]: filters[key] === value ? '' : value });
      }
    },
    [filters, setFilters],
  );

  const clear = useCallback(() => setRoute({ query: '' }, { replace: true }), []);

  const activeCount = useMemo(
    () => Object.entries(filters).filter(([, v]) => (Array.isArray(v) ? v.length > 0 : v !== '')).length,
    [filters],
  );

  const value = useMemo(() => ({ filters, setFilters, toggle, clear, activeCount, query: toQuery(filters) }), [filters, setFilters, toggle, clear, activeCount]);
  return <FilterContext.Provider value={value}>{children}</FilterContext.Provider>;
}

export function useFilters() {
  return useContext(FilterContext);
}
