import { AQI_CATEGORIES } from '../config/datasetConfig.js';

/** Return the AQI category object for a numeric AQI value (clamped at the top). */
export function getAQICategory(aqi) {
  if (aqi == null || Number.isNaN(aqi)) return null;
  const value = Number(aqi);
  for (const category of AQI_CATEGORIES) {
    if (value >= category.min && value <= category.max) return category;
  }
  // Values above the last threshold fall into the (open-ended) final category.
  return value > AQI_CATEGORIES[AQI_CATEGORIES.length - 1].max
    ? AQI_CATEGORIES[AQI_CATEGORIES.length - 1]
    : AQI_CATEGORIES[0];
}

export function getAQICategoryLabel(aqi) {
  const category = getAQICategory(aqi);
  return category ? category.label : '—';
}

export function getAQICategoryColor(aqi) {
  const category = getAQICategory(aqi);
  return category ? category.color : '#94a3b8';
}

/** Reasonable text color on top of a category fill. */
export function getAQICategoryTextColor(aqi) {
  const category = getAQICategory(aqi);
  if (!category) return '#0f172a';
  const hex = category.color.replace('#', '');
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.6 ? '#0f172a' : '#ffffff';
}

export function categoryOrder() {
  return AQI_CATEGORIES.map((c) => c.label);
}
