import type { Map as MapLibreMap } from 'maplibre-gl';

/**
 * Compatibility shim between @deck.gl/mapbox 9.4.x (interleaved `MapboxOverlay`) and
 * maplibre-gl 6.x.
 *
 * Why: in interleaved mode deck.gl derives its near/far clipping planes from the private
 * `map.transform.height`. MapLibre 6 no longer exposes `transform` on the Map instance, so deck.gl
 * reads `undefined`, its projection degenerates and nothing renders. Supplying the CSS height of the
 * canvas restores exactly the value deck.gl expects.
 *
 * How to remove: once @deck.gl/mapbox officially supports MapLibre 6 (check its changelog for
 * "maplibre 6" / `transform` handling), delete this file and its single call in MapCanvas.tsx, then
 * confirm the map still renders analytic layers in both 3D and Plan views.
 */
export function shimLegacyTransform(map: MapLibreMap) {
  if ('transform' in map && (map as { transform?: unknown }).transform) return;
  Object.defineProperty(map, 'transform', {
    configurable: true,
    get: () => ({ height: map.getCanvas().clientHeight }),
  });
}
