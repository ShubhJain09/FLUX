import 'maplibre-gl/dist/maplibre-gl.css';
import { AttributionControl, Map as MapLibreMap, setWorkerUrl, type PaddingOptions } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { MapboxOverlay } from '@deck.gl/mapbox';
import type { Layer, PickingInfo } from '@deck.gl/core';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { MAP_CENTER } from '../model/scenarios';
import type { StudioDocument } from '../model/document';
import { useStudio, type CameraView, type StudioAction, type StudioMode, type Tool } from '../state/StudioStore';
import { CameraControls } from './CameraControls';
import { shimLegacyTransform } from './deckMaplibreCompat';
import { buildTrips, pathLength, pointAlong, toBoundsLike, TRIP_LOOP_S } from './geometry';
import {
  buildPulseLayer, buildStaticLayers, buildTrailLayers, buildUnresolvedDashLayer, DASH_SPEED_MPS, TRAIL_LENGTH_S,
} from './layers';
import { WorldLabels } from './labels/WorldLabels';
import { applyBuildingState, applyFluxBaseStyle, BASE_STYLE_URL } from './mapStyle';
import {
  FRAME_SAMPLE_MS, initialQualityTier, lowerTier, measureFrameP90, QUALITY, qualityOverride, SLOW_FRAME_P90_MS, type QualityTier,
} from './quality';
import { buildMapScene, networkBounds, selectionPath, type PickTarget } from './scene';
import styles from './MapCanvas.module.css';

// MapLibre resolves its worker relative to its own module URL, which Vite's dependency bundling
// breaks. Point it at the worker file explicitly so it works in dev and in production builds.
setWorkerUrl(workerUrl);

/** Camera per handoff §6.3. */
const VIEWS: Record<CameraView, { pitch: number; bearing: number }> = {
  '3d': { pitch: 58, bearing: -19.5 },
  plan: { pitch: 0, bearing: 0 },
};
const START_CENTER: [number, number] = [MAP_CENTER[0], MAP_CENTER[1]];
const START_ZOOM = 15.3;
/** cameraForBounds fits a top-down footprint; pitched, the far half foreshortens so we can come closer. */
const PITCH_ZOOM_BONUS = 0.4;
const STYLE_TIMEOUT_MS = 10_000;
const CAMERA_MS = 800;
const FIT_MARGIN = 48;
const EARTH_CIRCUMFERENCE_M = 40_075_016.686;
/** Short form of BUILDING_HEIGHT_NOTE, shown beside the OSM credit. */
const BUILDING_ATTRIBUTION = 'Heights: OSM tags where present, else estimated · illustrative massing';

/** cubic-bezier(.2,.7,.2,1) (handoff §2), solved numerically for MapLibre's `easing(t)`. */
function easeOutFlux(t: number) {
  const [x1, y1, x2, y2] = [0.2, 0.7, 0.2, 1];
  const bezier = (s: number, a: number, b: number) => 3 * a * s * (1 - s) ** 2 + 3 * b * s * s * (1 - s) + s ** 3;
  let low = 0;
  let high = 1;
  for (let step = 0; step < 24; step += 1) {
    const mid = (low + high) / 2;
    if (bezier(mid, x1, x2) < t) low = mid; else high = mid;
  }
  return bezier((low + high) / 2, y1, y2);
}

const reducedMotionQuery = '(prefers-reduced-motion: reduce)';
function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia(reducedMotionQuery);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}
function useReducedMotion() {
  return useSyncExternalStore(subscribeReducedMotion, () => window.matchMedia(reducedMotionQuery).matches, () => false);
}

function pickOf(info: PickingInfo): PickTarget | null {
  const object: unknown = info.object;
  if (object && typeof object === 'object' && 'pick' in object) return (object as { pick: PickTarget }).pick;
  if (object && typeof object === 'object' && 'road' in object) return (object as { road: { pick: PickTarget } }).road.pick;
  return null;
}

/** Keeps the subject clear of the top bar and the right context panel (352 px, compact 316 px). */
function panelPadding(container: HTMLElement): PaddingOptions {
  const { clientWidth: width, clientHeight: height } = container;
  if (width < 900) return { top: 56, right: 0, bottom: 0, left: 0 };
  const compact = width < 1200 || height < 760;
  return { top: 56, right: (compact ? 316 : 352) + 16, bottom: 0, left: 0 };
}

interface Latest {
  tool: Tool;
  mode: StudioMode;
  cameraView: CameraView;
  document: StudioDocument;
  dispatch: (action: StudioAction) => void;
  onUnavailable: (reason: string) => void;
  reducedMotion: boolean;
}

export function MapCanvas({ onUnavailable }: { onUnavailable: (reason: string) => void }) {
  const { state, derived, dispatch } = useStudio();
  const { document, selection, tool, pendingRoadSource, mode, cameraView, layers, hover, focus, scenarioId } = state;
  const reducedMotion = useReducedMotion();
  const containerRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<MapboxOverlay | null>(null);
  /** The loaded map; null until the style is ready. Child overlays (labels, controls) mount on it. */
  const [map, setMap] = useState<MapLibreMap | null>(null);
  /** Rendering tier: from hardware hints or `?quality=`, stepped down once if the first frames are slow. */
  const [quality, setQuality] = useState<QualityTier>(initialQualityTier);
  const initialAntialias = useRef(QUALITY[quality].antialias);

  // Map event handlers are bound once; they read current values through this ref.
  const latest = useRef<Latest>({ tool, mode, cameraView, document, dispatch, onUnavailable, reducedMotion });
  useEffect(() => {
    latest.current = { tool, mode, cameraView, document, dispatch, onUnavailable, reducedMotion };
  });

  const resetView = useCallback((target: MapLibreMap, animate: boolean) => {
    const view = VIEWS[latest.current.cameraView];
    const bounds = networkBounds(latest.current.document);
    const fitted = bounds
      ? target.cameraForBounds(toBoundsLike(bounds), { padding: FIT_MARGIN, bearing: view.bearing, maxZoom: 16.4 })
      : undefined;
    const zoom = (fitted?.zoom ?? START_ZOOM) + (view.pitch > 10 ? PITCH_ZOOM_BONUS : 0);
    const camera = { center: fitted?.center ?? START_CENTER, zoom, ...view };
    if (animate && !latest.current.reducedMotion) target.easeTo({ ...camera, duration: CAMERA_MS, easing: easeOutFlux });
    else target.jumpTo(camera);
  }, []);

  // Create the map once per mount. StrictMode mounts twice; cleanup fully removes the first map.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let failed = false;
    let styleLoaded = false;
    const fail = (reason: string) => {
      if (failed) return;
      failed = true;
      latest.current.onUnavailable(reason);
    };

    let created: MapLibreMap;
    try {
      created = new MapLibreMap({
        container, style: BASE_STYLE_URL, center: START_CENTER, zoom: START_ZOOM,
        ...VIEWS[latest.current.cameraView], maxPitch: 85,
        attributionControl: false, canvasContextAttributes: { antialias: initialAntialias.current },
      });
    } catch (error) {
      fail(error instanceof Error ? error.message : 'The map could not start (WebGL unavailable).');
      return;
    }
    const instance = created;

    shimLegacyTransform(instance);
    // Bottom-right, above the camera controls: the observability ledger occupies the bottom-left corner.
    instance.addControl(new AttributionControl({ compact: true, customAttribution: BUILDING_ATTRIBUTION }), 'bottom-right');
    instance.getCanvas().setAttribute('aria-label',
      'Street map of the network. Arrow keys pan, plus and minus zoom, right-drag rotates.');
    instance.setPadding(panelPadding(container));

    let lastHover: string | null = null;
    const createOverlay = () => new MapboxOverlay({
      interleaved: true,
      layers: [],
      // Roads are a few pixels wide at district zoom; a small radius makes them comfortable to hit.
      pickingRadius: 8,
      onClick: info => {
        const { tool: currentTool, mode: currentMode, dispatch: send } = latest.current;
        const pick = pickOf(info);
        if (pick?.kind === 'junction') {
          send(currentTool === 'add-road'
            ? { type: 'pick-road-endpoint', junctionId: pick.id }
            : { type: 'select', selection: { kind: 'junction', id: pick.id } });
          return;
        }
        if (currentTool === 'add-junction') {
          const [lng, lat] = info.coordinate ?? [];
          if (lng !== undefined && lat !== undefined) send({ type: 'add-junction', at: { geo: [lng, lat] } });
          return;
        }
        if (currentTool !== 'select') return;
        if (pick?.kind === 'sensor') {
          send({ type: 'select', selection: { kind: 'road', id: pick.roadId } });
          if (currentMode === 'blackout') send({ type: 'set-measurement-enabled', roadId: pick.roadId, enabled: !pick.enabled });
          return;
        }
        send({ type: 'select', selection: pick ? { kind: 'road', id: pick.id } : null });
      },
      onHover: info => {
        const pick = pickOf(info);
        const roadId = pick?.kind === 'road' ? pick.id : pick?.kind === 'sensor' ? pick.roadId : null;
        if (roadId !== lastHover) {
          lastHover = roadId;
          latest.current.dispatch({ type: 'hover', roadId });
        }
        instance.getCanvas().style.cursor = info.picked ? 'pointer' : latest.current.tool === 'add-junction' ? 'crosshair' : '';
      },
    });

    let overlay: MapboxOverlay | null = null;
    const timeout = window.setTimeout(() => {
      if (!styleLoaded) fail('The map style did not load within 10 seconds.');
    }, STYLE_TIMEOUT_MS);

    instance.on('style.load', () => {
      styleLoaded = true;
      applyFluxBaseStyle(instance);
      resetView(instance, false);
      // deck.gl joins only once the style exists, so it never renders against a half-built map.
      if (!overlay) {
        overlay = createOverlay();
        instance.addControl(overlay);
        overlayRef.current = overlay;
      }
      setMap(instance);
    });
    instance.on('resize', () => instance.setPadding(panelPadding(container)));
    // Frame-time probe: once the map is first idle, sample ~3 s of frames (the overlay animates
    // continuously) and step down one tier if they are slow. A `?quality=` override pins the tier.
    const probe = { cancelled: false };
    if (!qualityOverride()) {
      instance.once('idle', () => {
        void measureFrameP90(FRAME_SAMPLE_MS, probe).then(p90 => {
          if (p90 !== null && p90 > SLOW_FRAME_P90_MS) setQuality(lowerTier);
        });
      });
    }
    instance.on('error', event => {
      // Individual tile failures are recoverable; a failure before the style loads is not.
      const fromSource = 'sourceId' in event && Boolean((event as { sourceId?: unknown }).sourceId);
      if (!styleLoaded && !fromSource) fail(event.error?.message ?? 'The map style could not be loaded.');
    });
    const onContextLost = () => fail('The WebGL context was lost.');
    instance.getCanvas().addEventListener('webglcontextlost', onContextLost);

    return () => {
      window.clearTimeout(timeout);
      probe.cancelled = true;
      instance.getCanvas().removeEventListener('webglcontextlost', onContextLost);
      // Detach first so any in-flight animation frame stops, then finalize deck.gl before the map.
      overlayRef.current = null;
      setMap(null);
      if (overlay) instance.removeControl(overlay);
      instance.remove();
    };
  }, [resetView]);

  const scene = useMemo(
    () => buildMapScene(document, derived, { mode, selection, hover, focus, pendingRoadSource }),
    [document, derived, mode, selection, hover, focus, pendingRoadSource],
  );
  const staticLayers = useMemo(() => buildStaticLayers(scene, layers.grid), [scene, layers.grid]);
  const strength = useMemo(() => new Map(scene.roads.map(road => [road.id, road.strength])), [scene]);

  // Illustrative dots only on determined roads with a positive value; trip geometry ignores selection.
  const settings = QUALITY[quality];
  const showDots = layers.dots && mode !== 'model' && !reducedMotion && settings.particleScale > 0;
  const trips = useMemo(() => {
    if (!showDots) return [];
    const roads = buildMapScene(document, derived, { mode, selection: null, hover: null, focus: null, pendingRoadSource: null })
      .roads.flatMap(road => (road.status === 'measured' || road.status === 'inferred') && road.value !== null && road.value > 0
        ? [{
          id: road.id, path: road.path,
          // Handoff formula; lower tiers thin the dots proportionally, never below one per road.
          count: Math.max(1, Math.round(Math.min(26, Math.max(2, Math.round(road.value / 55))) * settings.particleScale)),
          speed: 10 + road.value / 45,
        }]
        : []);
    return buildTrips(roads, TRAIL_LENGTH_S);
  }, [showDots, document, derived, mode, settings.particleScale]);

  useEffect(() => {
    if (map) applyBuildingState(map, { visible: layers.buildings, dimmed: scene.focusActive, tier: quality });
  }, [map, layers.buildings, scene.focusActive, quality]);

  // Push layers to deck.gl. Only the dots, sensor pulse and unresolved dashes change per frame;
  // everything else is the memoised static set.
  useEffect(() => {
    const overlay = overlayRef.current;
    if (!map || !overlay) return;
    const render = (time: number | null) => {
      if (overlayRef.current !== overlay) return;
      const animated: Layer[] = [buildUnresolvedDashLayer(scene, time === null ? 0 : time * DASH_SPEED_MPS)];
      if (time !== null && settings.pulse) animated.push(buildPulseLayer(scene, time));
      if (time !== null && trips.length) animated.push(...buildTrailLayers(trips, time % TRIP_LOOP_S, strength, settings.particleHeads));
      overlay.setProps({ layers: [...staticLayers.ground, ...animated, ...staticLayers.marks, ...staticLayers.top] });
    };
    // Reduced motion: static dashes, no pulses, no dots (handoff §10).
    if (reducedMotion) {
      render(null);
      return;
    }
    let frame = 0;
    const tick = (now: number) => {
      if (overlayRef.current !== overlay) return;
      render(now / 1000);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [map, scene, staticLayers, trips, strength, reducedMotion, settings]);

  // Top bar 3D / Plan.
  const firstView = useRef(true);
  useEffect(() => {
    if (!map) return;
    if (firstView.current) {
      firstView.current = false;
      return;
    }
    // Re-fit the network for the new pitch: Plan's top-down footprint needs a different zoom.
    resetView(map, true);
  }, [map, cameraView, resetView]);

  // A newly loaded scenario is framed from the default view.
  const framedScenario = useRef(scenarioId);
  useEffect(() => {
    if (!map || framedScenario.current === scenarioId) return;
    framedScenario.current = scenarioId;
    if (scenarioId !== null) resetView(map, true);
  }, [map, scenarioId, resetView]);

  // On select, frame the road: midpoint, fitting max(720, min(1100, length × 2.4)) m across.
  useEffect(() => {
    if (!map) return;
    const path = selectionPath(latest.current.document, selection);
    if (!path?.length) return;
    const center = pointAlong(path, 0.5).position;
    const camera: { center: [number, number]; zoom?: number } = { center };
    if (path.length > 1) {
      const span = Math.max(720, Math.min(1100, pathLength(path) * 2.4));
      const padding = map.getPadding();
      const visible = Math.max(320, map.getContainer().clientWidth - (padding.left ?? 0) - (padding.right ?? 0));
      camera.zoom = Math.log2((EARTH_CIRCUMFERENCE_M * Math.cos((center[1] * Math.PI) / 180) * visible) / (512 * span));
    }
    if (latest.current.reducedMotion) map.jumpTo(camera);
    else map.easeTo({ ...camera, duration: CAMERA_MS, easing: easeOutFlux });
  }, [map, selection]);

  return (
    <div className={styles.root} data-component="MapCanvas" data-ready={map !== null} data-quality={quality}>
      <div ref={containerRef} className={styles.map} />
      <div className={styles.vignette} aria-hidden="true" />
      {map && <WorldLabels map={map} />}
      {map && <CameraControls map={map} reducedMotion={reducedMotion} onReset={() => resetView(map, true)} />}
    </div>
  );
}
