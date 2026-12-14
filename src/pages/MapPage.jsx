import React, { useEffect, useMemo, useState } from 'react';
import { CircleMarker, MapContainer, TileLayer, Tooltip } from 'react-leaflet';
import { useApi } from '../hooks/useApi.js';
import { fmt, withUnit } from '../lib/format.js';
import { loadCountries, matchFeature } from '../lib/geo.js';
import { AQI_CATEGORIES, METRIC_OPTIONS, metricMeta } from '../lib/metrics.js';
import { sequential } from '../theme/colors.js';
import { useTheme } from '../theme/ThemeContext.jsx';
import { useFilters } from '../state/FilterContext.jsx';
import { getAQICategory } from '../utils/aqiCategories.js';
import { Panel } from '../components/ui/ChartCard.jsx';
import { Segmented, Select } from '../components/ui/Controls.jsx';
import { EmptyBlock, ErrorBlock, Skeleton } from '../components/ui/StateView.jsx';
import { Choropleth, FitBounds, HeatLayer, ResizeWatcher } from '../components/map/MapLayers.jsx';
import ChartInfo from '../components/ui/ChartInfo.jsx';
import TermInfo from '../components/ui/TermInfo.jsx';

const LAYERS = [
  { value: 'markers', label: 'Markers' },
  { value: 'heat', label: 'Heatmap' },
  { value: 'choropleth', label: 'Countries' },
];

function Legend({ meta, metric, layer, domain }) {
  const { theme, chrome } = useTheme();
  if (!domain) return null;
  const categorical = metric === 'aqi' && layer === 'markers';
  return (
    <div className="pointer-events-none absolute bottom-3 left-3 z-[500] max-w-[220px] rounded-lg border border-line bg-surface/95 p-2.5 text-xs shadow-card">
      <p className="mb-1.5 font-semibold text-fg">
        {layer === 'heat' ? 'Intensity: ' : 'Average '}
        {meta.label}
        {meta.unit && meta.unit !== 'index' ? ` (${meta.unit})` : ''}
      </p>
      {categorical ? (
        <ul className="space-y-0.5">
          {AQI_CATEGORIES.map((c) => (
            <li key={c.key} className="flex items-center gap-1.5 text-fg2">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full border border-black/25" style={{ backgroundColor: c.color }} aria-hidden="true" />
              {c.label} <span className="tabular text-fg3">({c.min}–{c.max})</span>
            </li>
          ))}
        </ul>
      ) : (
        <>
          <div className="h-2.5 w-full rounded" style={{ background: `linear-gradient(90deg, ${[0, 0.25, 0.5, 0.75, 1].map((t) => sequential(t, theme)).join(',')})` }} aria-hidden="true" />
          <div className="tabular mt-1 flex justify-between text-fg2">
            <span>{fmt(domain.min, meta.decimals)}</span>
            <span>{fmt(domain.max, meta.decimals)}</span>
          </div>
          {layer === 'choropleth' && (
            <div className="mt-1.5 flex items-center gap-1.5 text-fg2">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full border"
                style={{ backgroundColor: chrome.text, borderColor: chrome.surface }}
                aria-hidden="true"
              />
              Monitoring station locations
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function MapPage() {
  const { filters, toggle } = useFilters();
  const { theme, chrome } = useTheme();
  const [metric, setMetric] = useState('aqi');
  const [layer, setLayer] = useState('markers');
  const [heatError, setHeatError] = useState(null);
  const [geo, setGeo] = useState({ status: 'idle', data: null, error: null });
  const meta = metricMeta(metric);

  // The map keeps showing every location so a selection stands out; the location
  // filters (continent / country / city) are highlighted instead of applied.
  const mapFilters = useMemo(() => ({ ...filters, continent: '', country: '', city: '' }), [filters]);
  const q = useApi('/map', { filters: mapFilters, metric });
  const data = q.data;

  useEffect(() => {
    if (layer !== 'choropleth' || geo.status === 'ready') return;
    setGeo((g) => ({ ...g, status: 'loading', error: null }));
    loadCountries().then(
      (d) => setGeo({ status: 'ready', data: d, error: null }),
      (error) => setGeo({ status: 'error', data: null, error }),
    );
  }, [layer, geo.status]);

  const domain = data?.domain;
  const norm = (v, d = domain) => (d && d.max > d.min ? (v - d.min) / (d.max - d.min) : 0.5);
  const maxCount = data?.locations.length ? Math.max(...data.locations.map((l) => l.count)) : 1;

  const colorFor = (loc) => {
    if (metric === 'aqi' && layer === 'markers') return getAQICategory(loc.value)?.color || chrome.muted;
    return sequential(norm(loc.value), theme);
  };

  const heatPoints = useMemo(() => (data ? data.locations.map((l) => [l.lat, l.lon, Math.max(0.08, norm(l.value))]) : []), [data]); // eslint-disable-line react-hooks/exhaustive-deps
  const gradient = useMemo(() => ({ 0.15: sequential(0.1, theme), 0.5: sequential(0.5, theme), 1: sequential(1, theme) }), [theme]);
  const latLngs = useMemo(() => (data ? data.locations.map((l) => [l.lat, l.lon]) : []), [data]);

  // Choropleth: join country values to boundary features by name.
  const choro = useMemo(() => {
    if (!data || !geo.data) return null;
    const features = geo.data.features;
    const byFeature = new Map();
    const unmatched = [];
    for (const c of data.countries) {
      const f = matchFeature(c.country, features);
      if (f) byFeature.set(f, c);
      else unmatched.push(c.country);
    }
    const vals = data.countries.map((c) => c.value);
    return { byFeature, unmatched, domain: vals.length ? { min: Math.min(...vals), max: Math.max(...vals) } : null };
  }, [data, geo.data]);

  const styleKey = `${metric}|${theme}|${filters.country}|${data?.countries.length}|${data ? Math.round(data.countries.reduce((a, c) => a + c.value, 0)) : 0}`;
  const styleFor = (feature) => {
    const c = choro?.byFeature.get(feature);
    const selected = c && filters.country === c.country;
    return {
      fillColor: c ? sequential(norm(c.value, choro.domain), theme) : chrome.grid,
      fillOpacity: c ? 0.85 : 0.35,
      color: selected ? chrome.text : chrome.surface,
      weight: selected ? 2.5 : 0.8,
    };
  };
  const onEach = (feature, lyr) => {
    const c = choro?.byFeature.get(feature);
    if (!c) return;
    lyr.bindTooltip(`${c.country}: ${withUnit(c.value, meta)} (${fmt(c.count)} records)`, { sticky: true });
    lyr.on('click', () => toggle('country', c.country));
  };

  const ranked = data ? [...data.locations].sort((a, b) => b.value - a.value) : [];
  const empty = data && data.locations.length === 0;

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0 space-y-3">
        <Panel className="flex flex-wrap items-end gap-x-4 gap-y-3 p-3">
          <Select label="Measure" value={metric} onChange={setMetric} options={METRIC_OPTIONS} info={<TermInfo id={metric} />} />
          <div>
            <p className="mb-1 text-xs font-medium text-fg2">Layer</p>
            <Segmented
              label="Map layer"
              value={layer}
              onChange={(value) => {
                setLayer(value);
                setHeatError(null);
              }}
              options={LAYERS}
            />
          </div>
          <ChartInfo id={{ markers: 'map-markers', heat: 'map-heat', choropleth: 'map-choropleth' }[layer]} align="left" className="pb-0.5" />
          <p className="text-xs text-fg2 sm:ml-auto sm:max-w-sm">Click a marker or country to filter every view to it; click again to clear. The date and category filters also apply here.</p>
        </Panel>

        <Panel className="relative isolate overflow-hidden" aria-label="Map of measurement locations">
          <div className="relative h-[460px] md:h-[600px]" role="application" aria-label="Interactive map. A list of the same locations follows the map.">
            <MapContainer center={[20, 10]} zoom={2} minZoom={2} worldCopyJump scrollWheelZoom className="h-full w-full">
              <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' />
              <ResizeWatcher />
              <FitBounds points={latLngs} signature={`${latLngs.length}|${metric}`} />
              {layer === 'markers' &&
                data?.locations.map((loc) => {
                  const selected = filters.city === loc.city;
                  return (
                    <CircleMarker
                      key={loc.stationId}
                      center={[loc.lat, loc.lon]}
                      radius={5 + 11 * Math.sqrt(loc.count / maxCount)}
                      pathOptions={{ color: selected ? chrome.text : chrome.surface, weight: selected ? 3 : 1.5, fillColor: colorFor(loc), fillOpacity: selected ? 1 : 0.85 }}
                      eventHandlers={{ click: () => toggle('city', loc.city) }}
                    >
                      <Tooltip direction="top" offset={[0, -6]} opacity={1}>
                        <span className="text-xs font-semibold">{loc.city}, {loc.country}</span>
                        <br />
                        <span className="text-xs">
                          {meta.label}: {withUnit(loc.value, meta)} · {fmt(loc.count)} records
                        </span>
                      </Tooltip>
                    </CircleMarker>
                  );
                })}
              {layer === 'heat' && heatPoints.length > 0 && <HeatLayer points={heatPoints} gradient={gradient} onError={setHeatError} />}
              {layer === 'heat' &&
                data?.locations
                  .filter((loc) => filters.city === loc.city)
                  .map((loc) => (
                    <CircleMarker
                      key={`selected-${loc.stationId}`}
                      center={[loc.lat, loc.lon]}
                      pane="markerPane"
                      radius={8}
                      pathOptions={{ color: chrome.surface, weight: 2, fillColor: '#dc2626', fillOpacity: 1 }}
                      interactive={false}
                    />
                  ))}
              {layer === 'choropleth' && geo.status === 'ready' && choro && <Choropleth geo={geo.data} styleFor={styleFor} onEach={onEach} styleKey={styleKey} />}
              {layer === 'choropleth' && geo.status === 'ready' &&
                data?.locations.map((loc) => (
                  <CircleMarker key={loc.stationId} center={[loc.lat, loc.lon]} radius={2.5} pathOptions={{ color: chrome.surface, weight: 1, fillColor: chrome.text, fillOpacity: 0.9 }} interactive={false} />
                ))}
            </MapContainer>

            <Legend meta={meta} metric={metric} layer={layer} domain={layer === 'choropleth' && choro?.domain ? choro.domain : domain} />

            {(q.loading && !data) || (layer === 'choropleth' && geo.status === 'loading') ? (
              <div className="absolute inset-0 z-[600] flex items-center justify-center bg-surface/70" role="status">
                <div className="w-64 space-y-2 rounded-lg bg-surface p-4 shadow-card">
                  <Skeleton className="h-3 w-32" />
                  <Skeleton className="h-3 w-48" />
                  <span className="sr-only">Loading map data</span>
                </div>
              </div>
            ) : null}
            {q.error && !data && (
              <div className="absolute inset-0 z-[600] flex items-center justify-center bg-surface/90">
                <ErrorBlock message={q.error.message} onRetry={q.reload} />
              </div>
            )}
            {empty && (
              <div className="absolute inset-0 z-[600] flex items-center justify-center bg-surface/85">
                <EmptyBlock title="No locations to map" message="No records match the date and category filters." />
              </div>
            )}
            {layer === 'heat' && heatError && (
              <p role="alert" className="absolute left-3 right-3 top-3 z-[600] rounded-lg border border-bad bg-surface/95 p-3 text-sm text-bad shadow-card">
                Could not load the heatmap: {heatError.message}
              </p>
            )}
            {q.refreshing && <span className="absolute right-3 top-3 z-[500] rounded-md bg-surface/95 px-2 py-1 text-xs text-fg2 shadow-card" role="status">Updating…</span>}
          </div>
          {layer === 'choropleth' && geo.status === 'error' && (
            <p role="alert" className="border-t border-line px-4 py-2 text-sm text-bad">{geo.error.message} Switch to Markers to keep exploring.</p>
          )}
          {layer === 'choropleth' && choro && choro.unmatched.length > 0 && (
            <p className="border-t border-line px-4 py-2 text-xs text-fg2">
              {choro.unmatched.join(', ')} {choro.unmatched.length === 1 ? 'is' : 'are'} too small for the country outlines at this detail level, so {choro.unmatched.length === 1 ? 'it appears' : 'they appear'} only as dots and in the list.
            </p>
          )}
        </Panel>
      </div>

      <Panel className="flex min-h-0 flex-col p-4 xl:max-h-[760px]">
        <h2 className="text-sm font-semibold text-fg">Locations by {meta.label}</h2>
        <p className="mb-2 text-xs text-fg2">Same data as the map, as a list. Click to filter.</p>
        {!data ? (
          <div className="space-y-2" aria-busy="true">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-8" />
            ))}
          </div>
        ) : ranked.length === 0 ? (
          <p className="text-sm text-fg2">No locations.</p>
        ) : (
          <ol className="min-h-0 flex-1 divide-y divide-line overflow-y-auto">
            {ranked.map((loc, i) => {
              const selected = filters.city === loc.city;
              return (
                <li key={loc.stationId}>
                  <button type="button" onClick={() => toggle('city', loc.city)} aria-pressed={selected} className={`flex w-full items-center gap-2 px-1.5 py-2 text-left text-sm hover:bg-surface2 ${selected ? 'bg-accent/10' : ''}`}>
                    <span className="tabular w-6 text-xs text-fg3">{i + 1}</span>
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full border border-black/20" style={{ backgroundColor: colorFor(loc) }} aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-fg">{loc.city}</span>
                      <span className="block truncate text-xs text-fg2">{loc.country}</span>
                    </span>
                    <span className="tabular text-sm font-medium text-fg">{fmt(loc.value, meta.decimals)}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        )}
      </Panel>
    </div>
  );
}
