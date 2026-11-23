import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getDataset } from '../api/client.js';

const DatasetContext = createContext(null);

/**
 * The stored dataset (summary, filter options, upload history). `version` bumps
 * whenever the data changes so every analytics query refetches.
 */
export function DatasetProvider({ children }) {
  const [state, setState] = useState({ status: 'loading', dataset: null, error: null });
  const [version, setVersion] = useState(0);

  const refresh = useCallback(async () => {
    try {
      const dataset = await getDataset();
      setState({ status: dataset.summary.recordCount > 0 ? 'ready' : 'empty', dataset, error: null });
      setVersion((v) => v + 1);
    } catch (error) {
      setState((prev) => ({ ...prev, status: prev.dataset ? prev.status : 'error', error }));
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  /** Use the dataset returned by an upload commit without another request. */
  const replace = useCallback((dataset) => {
    setState({ status: dataset.summary.recordCount > 0 ? 'ready' : 'empty', dataset, error: null });
    setVersion((v) => v + 1);
  }, []);

  const locate = useCallback(
    (city) => {
      const tree = state.dataset?.options?.tree || {};
      for (const [continent, countries] of Object.entries(tree)) {
        for (const [country, cities] of Object.entries(countries)) if (cities.includes(city)) return { continent, country };
      }
      return null;
    },
    [state.dataset],
  );

  const value = useMemo(() => ({ ...state, version, refresh, replace, locate }), [state, version, refresh, replace, locate]);
  return <DatasetContext.Provider value={value}>{children}</DatasetContext.Provider>;
}

export function useDataset() {
  return useContext(DatasetContext);
}
