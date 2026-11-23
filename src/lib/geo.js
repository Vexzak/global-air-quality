/**
 * Country boundaries (Natural Earth 1:110m, public domain) are served from
 * /data/countries.geo.json. It is the only non-user data the app ships: pure
 * geometry for drawing the choropleth, no measurements.
 */
let promise = null;
export function loadCountries() {
  if (!promise) {
    promise = fetch('/data/countries.geo.json')
      .then((r) => {
        if (!r.ok) throw new Error('Country boundaries could not be loaded.');
        return r.json();
      })
      .catch((error) => {
        promise = null;
        throw error;
      });
  }
  return promise;
}

/** Names in the data that differ from the boundary file. */
const ALIASES = {
  'United States': ['United States of America'],
  USA: ['United States of America'],
  UK: ['United Kingdom'],
  'Czech Republic': ['Czechia'],
  'Ivory Coast': ["Côte d'Ivoire"],
  Russia: ['Russia', 'Russian Federation'],
};

/** Names a boundary feature can be matched by. */
export function featureNames(feature) {
  const p = feature.properties || {};
  return [p.ADMIN, p.NAME, p.NAME_LONG, p.SOVEREIGNT].filter(Boolean);
}

/** Map a data country name to the boundary feature it should colour, or null. */
export function matchFeature(country, features) {
  const wanted = [country, ...(ALIASES[country] || [])].map((n) => n.toLowerCase());
  return features.find((f) => featureNames(f).some((n) => wanted.includes(n.toLowerCase()))) || null;
}
