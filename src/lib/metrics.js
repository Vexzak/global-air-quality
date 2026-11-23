import { useCallback } from 'react';
import { AQI_CATEGORIES, METRICS } from '../config/datasetConfig.js';
import { useDataset } from '../state/DatasetContext.jsx';
import { useTheme } from '../theme/ThemeContext.jsx';

export { AQI_CATEGORIES, METRICS };

const BY_KEY = Object.fromEntries(METRICS.map((m) => [m.key, m]));
export const metricMeta = (key) => BY_KEY[key] || BY_KEY.aqi;

const unitText = (m) => (m.unit && m.unit !== 'index' ? ` (${m.unit})` : '');

/** Options for a <Select>, grouped (index / pollutants / weather). */
export const METRIC_OPTIONS = Object.values(
  METRICS.reduce((acc, m) => {
    (acc[m.group] ||= { label: m.group, options: [] }).options.push({ value: m.key, label: `${m.label}${unitText(m)}` });
    return acc;
  }, {}),
);

export const metricLabel = (m) => `${m.label}${unitText(m)}`;

export const categoryByKey = Object.fromEntries(AQI_CATEGORIES.map((c) => [c.key, c]));

/**
 * Colours follow the entity, never its rank: a continent keeps its hue whatever
 * the filters hide. Selections (cities, countries) take hues in selection order.
 */
export function useColors() {
  const { series } = useTheme();
  const { dataset } = useDataset();
  const continents = dataset?.options?.continents || [];
  const continentColor = useCallback(
    (name) => {
      const i = continents.indexOf(name);
      return series[(i < 0 ? 0 : i) % series.length];
    },
    [continents, series],
  );
  const slot = useCallback((i) => series[i % series.length], [series]);
  return { series, continentColor, slot };
}

/** Last calendar day of a "YYYY-MM" month. */
export function monthRange(key) {
  const [y, m] = key.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { startDate: `${key}-01`, endDate: `${key}-${String(last).padStart(2, '0')}` };
}
