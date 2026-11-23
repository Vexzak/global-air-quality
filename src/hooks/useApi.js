import { useCallback, useEffect, useState } from 'react';
import { post } from '../api/client.js';
import { useDataset } from '../state/DatasetContext.jsx';

/**
 * POST an analytics query and track loading / error. The previous result stays
 * visible while a new one loads (`refreshing`), so charts do not flash empty on
 * every filter change. Refetches automatically when the stored data changes.
 */
export function useApi(path, params, { enabled = true } = {}) {
  const { version } = useDataset();
  const key = enabled ? `${version}|${path}|${JSON.stringify(params)}` : null;
  const [state, setState] = useState({ data: null, error: null, loading: enabled });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!key) return undefined;
    const controller = new AbortController();
    setState((s) => ({ ...s, loading: true, error: null }));
    post(path, params, controller.signal)
      .then((data) => setState({ data, error: null, loading: false }))
      .catch((error) => {
        if (error?.name === 'AbortError') return;
        setState((s) => ({ ...s, error, loading: false }));
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, refreshing: state.loading && state.data != null, reload };
}
