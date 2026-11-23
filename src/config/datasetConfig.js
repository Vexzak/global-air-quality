/**
 * Single source of truth for the dataset schema.
 *
 * To use a different CSV, only change the values in COLUMN_NAMES below so they
 * match your file's headers. Headers are matched case-insensitively and
 * whitespace-insensitively, so "PM2.5 (ug/m3)" must be written exactly as it
 * appears in the file (case aside).
 *
 * Expected headers:
 *   date, city, country, continent, station_id, latitude, longitude,
 *   so2_ppb, no2_ppb, o3_ppb, co_mgm3, pm25_ugm3, pm10_ugm3, aqi,
 *   temperature_celsius, relative_humidity_pct, wind_speed_kmh
 *   (+ optional aqi_category)
 */

export const COLUMN_NAMES = {
  date: 'date',
  city: 'city',
  country: 'country',
  continent: 'continent',
  stationId: 'station_id',
  latitude: 'latitude',
  longitude: 'longitude',
  so2: 'so2_ppb',
  no2: 'no2_ppb',
  o3: 'o3_ppb',
  co: 'co_mgm3',
  pm25: 'pm25_ugm3',
  pm10: 'pm10_ugm3',
  aqi: 'aqi',
  temperature: 'temperature_celsius',
  humidity: 'relative_humidity_pct',
  windSpeed: 'wind_speed_kmh',
};

/** Every column that must be present for a CSV to be accepted. */
export const REQUIRED_COLUMNS = Object.values(COLUMN_NAMES);

/**
 * Recognised but optional columns. They are not required for a CSV to load, but
 * they are mapped when present so they can be referenced by name.
 */
export const OPTIONAL_COLUMN_NAMES = {
  aqiCategory: 'aqi_category',
};

/** Pollutants shown in the pollutant analysis section. */
export const POLLUTANTS = [
  { key: 'pm25', column: COLUMN_NAMES.pm25, label: 'PM2.5', unit: 'µg/m³', decimals: 2, color: '#dc2626' },
  { key: 'pm10', column: COLUMN_NAMES.pm10, label: 'PM10', unit: 'µg/m³', decimals: 2, color: '#ea580c' },
  { key: 'so2', column: COLUMN_NAMES.so2, label: 'SO₂', unit: 'ppb', decimals: 2, color: '#d97706' },
  { key: 'no2', column: COLUMN_NAMES.no2, label: 'NO₂', unit: 'ppb', decimals: 2, color: '#16a34a' },
  { key: 'o3', column: COLUMN_NAMES.o3, label: 'O₃', unit: 'ppb', decimals: 2, color: '#2563eb' },
  { key: 'co', column: COLUMN_NAMES.co, label: 'CO', unit: 'mg/m³', decimals: 3, color: '#7c3aed' },
];

/** AQI bands. Edit the thresholds and colors here. */
export const AQI_CATEGORIES = [
  { key: 'good', label: 'Good', min: 0, max: 50, color: '#00e400' },
  { key: 'moderate', label: 'Moderate', min: 51, max: 100, color: '#ffff00' },
  { key: 'usg', label: 'Unhealthy for Sensitive Groups', min: 101, max: 150, color: '#ff7e00' },
  { key: 'unhealthy', label: 'Unhealthy', min: 151, max: 200, color: '#ff0000' },
  { key: 'veryUnhealthy', label: 'Very Unhealthy', min: 201, max: 300, color: '#8f3f97' },
  { key: 'hazardous', label: 'Hazardous', min: 301, max: 500, color: '#7e0023' },
];

/** Valid numeric ranges used while cleaning the uploaded data. */
export const VALID_RANGES = {
  aqi: [0, 500],
  latitude: [-90, 90],
  longitude: [-180, 180],
};

/** Extra numeric fields usable for the environmental correlation section. */
export const ENVIRONMENTAL_FACTORS = [
  { key: 'temperature', column: COLUMN_NAMES.temperature, label: 'Temperature', unit: '°C', color: '#dc2626' },
  { key: 'humidity', column: COLUMN_NAMES.humidity, label: 'Relative Humidity', unit: '%', color: '#2563eb' },
  { key: 'windSpeed', column: COLUMN_NAMES.windSpeed, label: 'Wind Speed', unit: 'km/h', color: '#16a34a' },
];

/** Points drawn in the scatter sections after deterministic sampling. */
export const SCATTER_SAMPLE_SIZE = 5000;
export const ENV_SCATTER_SAMPLE_SIZE = 1500;
/** Locations need at least this many measurements to enter the ranking. */
export const MIN_RANKING_MEASUREMENTS = 30;
/** Hard cap on map grid cells drawn at once. */
export const MAX_MAP_CELLS = 4000;

/**
 * Every numeric measure the analytics can chart, in display order.
 * `aqi` first, then pollutants, then weather.
 */
export const METRICS = [
  { key: 'aqi', label: 'AQI', unit: 'index', decimals: 1, group: 'Air quality index' },
  ...POLLUTANTS.map((p) => ({ key: p.key, label: p.label, unit: p.unit, decimals: p.decimals, group: 'Pollutants' })),
  ...ENVIRONMENTAL_FACTORS.map((e) => ({ key: e.key, label: e.label, unit: e.unit, decimals: 1, group: 'Weather' })),
];

/**
 * Field specification used by the upload validator. Every field is required: a
 * blank value in any of them triggers the "blank fields" review. Set
 * `required: false` on a field to let it stay blank.
 * type: 'text' | 'number' | 'date'; min/max are inclusive sanity ranges.
 */
export const FIELD_SPECS = [
  { key: 'date', column: COLUMN_NAMES.date, label: 'Date', type: 'date', required: true },
  { key: 'city', column: COLUMN_NAMES.city, label: 'City', type: 'text', required: true },
  { key: 'country', column: COLUMN_NAMES.country, label: 'Country', type: 'text', required: true },
  { key: 'continent', column: COLUMN_NAMES.continent, label: 'Continent', type: 'text', required: true },
  { key: 'stationId', column: COLUMN_NAMES.stationId, label: 'Station ID', type: 'text', required: true },
  { key: 'latitude', column: COLUMN_NAMES.latitude, label: 'Latitude', type: 'number', required: true, min: -90, max: 90 },
  { key: 'longitude', column: COLUMN_NAMES.longitude, label: 'Longitude', type: 'number', required: true, min: -180, max: 180 },
  { key: 'pm25', column: COLUMN_NAMES.pm25, label: 'PM2.5', type: 'number', required: true, min: 0 },
  { key: 'pm10', column: COLUMN_NAMES.pm10, label: 'PM10', type: 'number', required: true, min: 0 },
  { key: 'no2', column: COLUMN_NAMES.no2, label: 'NO₂', type: 'number', required: true, min: 0 },
  { key: 'so2', column: COLUMN_NAMES.so2, label: 'SO₂', type: 'number', required: true, min: 0 },
  { key: 'o3', column: COLUMN_NAMES.o3, label: 'O₃', type: 'number', required: true, min: 0 },
  { key: 'co', column: COLUMN_NAMES.co, label: 'CO', type: 'number', required: true, min: 0 },
  { key: 'aqi', column: COLUMN_NAMES.aqi, label: 'AQI', type: 'number', required: true, min: 0, max: 500 },
  { key: 'temperature', column: COLUMN_NAMES.temperature, label: 'Temperature', type: 'number', required: true, min: -90, max: 60 },
  { key: 'humidity', column: COLUMN_NAMES.humidity, label: 'Humidity', type: 'number', required: true, min: 0, max: 100 },
  { key: 'windSpeed', column: COLUMN_NAMES.windSpeed, label: 'Wind speed', type: 'number', required: true, min: 0 },
];

/** Dimensions records can be grouped by. */
export const DIMENSIONS = [
  { key: 'continent', label: 'Continent' },
  { key: 'country', label: 'Country' },
  { key: 'city', label: 'City' },
];
