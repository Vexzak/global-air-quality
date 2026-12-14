import React, { useEffect, useMemo } from 'react';
import L from 'leaflet';
import { GeoJSON, useMap } from 'react-leaflet';

/** Load the canvas heat layer only when the user selects it. */
export function HeatLayer({ points, gradient, onError }) {
  const map = useMap();
  useEffect(() => {
    let layer = null;
    let cancelled = false;
    import('leaflet.heat')
      .then(({ HeatLayer: LeafletHeatLayer }) => {
        if (cancelled) return;
        layer = new LeafletHeatLayer(points, { radius: 34, blur: 24, maxZoom: 6, max: 1, minOpacity: 0.35, gradient });
        layer.addTo(map);
      })
      .catch((error) => {
        if (!cancelled) onError(error instanceof Error ? error : new Error(String(error)));
      });
    return () => {
      cancelled = true;
      if (layer) map.removeLayer(layer);
    };
  }, [map, points, gradient, onError]);
  return null;
}

/** Zoom to the data whenever the set of locations changes. */
export function FitBounds({ points, signature }) {
  const map = useMap();
  useEffect(() => {
    if (points.length === 0) return;
    const bounds = L.latLngBounds(points);
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 5 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, signature]);
  return null;
}

/** Keep Leaflet's size in sync with its container (layout changes, sidebar, rotation). */
export function ResizeWatcher() {
  const map = useMap();
  useEffect(() => {
    const node = map.getContainer();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(node);
    return () => observer.disconnect();
  }, [map]);
  return null;
}

/**
 * Country choropleth. Leaflet's GeoJSON layer does not restyle on prop changes,
 * so the parent passes a `styleKey` that remounts it when colours should change.
 */
export function Choropleth({ geo, styleFor, onEach, styleKey }) {
  const data = useMemo(() => geo, [geo]);
  return <GeoJSON key={styleKey} data={data} style={styleFor} onEachFeature={onEach} />;
}
