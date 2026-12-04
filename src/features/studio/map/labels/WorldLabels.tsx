import type { Map as MapLibreMap } from 'maplibre-gl';
import { useEffect, useLayoutEffect, useMemo, useRef, type CSSProperties } from 'react';
import type { RoadId } from '../../../../core/index';
import { hasGeography, roadLabel, roadPath, type LngLat, type StudioDocument } from '../../model/document';
import { LOOK_STYLE, roadLook, type LookStatus, type RoadLook } from '../../state/look';
import { useStudio, type LedgerFocus, type StudioMode } from '../../state/StudioStore';
import type { StudioDerived } from '../../state/studioView';
import { BENGALURU_DISTRICTS, formatFlow, pointAlong, ReservedSpace, type Rect } from './placement';
import styles from './WorldLabels.module.css';

const HIDDEN = 'translate(-9999px,0)';
/** Prototype constants (handoff §6.4). */
const TOP_LIMIT = 62;
const FLAG_WIDTH = 196;
const LEADER_MIN = 28;
const LEADER_MAX = 118;
const SENSOR_AT = 0.36;
/** Candidate tags sit further along than sensor flags, so a road with an offline sensor shows both. */
const CANDIDATE_AT = 0.64;
const RESERVE_REFRESH_MS = 250;
const DETERMINED: readonly LookStatus[] = ['measured', 'inferred', 'forced', 'conflict', 'infeasible'];

interface Anchored { key: string; at: LngLat }
interface ChipItem extends Anchored { roadId: RoadId; look: RoadLook; value: string }
interface SensorItem extends Anchored { roadId: RoadId; sensorId: string; enabled: boolean }
interface CandidateItem extends Anchored { roadId: RoadId; gain: number }
interface BoundaryItem extends Anchored { dir: 'IN' | 'OUT'; value: number }
interface DistrictItem extends Anchored { name: string }
interface FlagItem { roadId: RoadId; at: LngLat; look: RoadLook; name: string; from: string; to: string }

interface LabelModel {
  chips: ChipItem[];
  sensors: SensorItem[];
  candidates: CandidateItem[];
  boundaries: BoundaryItem[];
  districts: DistrictItem[];
}

/** A road's value for display, only when the engine determined one; never for unresolved or unsolved roads. */
function shownValue(look: RoadLook) {
  return look.value !== null && DETERMINED.includes(look.status) ? formatFlow(look.value) : '';
}

function buildModel(document: StudioDocument, derived: StudioDerived, mode: StudioMode): LabelModel {
  const geographic = hasGeography(document);
  const along = (roadId: RoadId, t: number) => {
    const path = roadPath(document, roadId);
    return path ? pointAlong(path, t) : null;
  };
  const chips: ChipItem[] = document.network.roads.flatMap(road => {
    const at = along(road.id, 0.5);
    if (!at) return [];
    const look = roadLook(derived, mode, road.id);
    return [{ key: `chip:${road.id}`, at, roadId: road.id, look, value: shownValue(look) }];
  });
  const sensors: SensorItem[] = derived.sensors.flatMap(sensor => {
    const at = along(sensor.roadId, SENSOR_AT);
    return at ? [{ key: `sensor:${sensor.id}`, at, roadId: sensor.roadId, sensorId: sensor.id, enabled: sensor.enabled }] : [];
  });
  // Discover suggests locations only. A tag carries the gain, never a value.
  const candidates: CandidateItem[] = mode !== 'discover' ? [] : derived.discover.groups.flatMap(group => {
    const roadId = group.roadIds[0];
    const at = roadId ? along(roadId, CANDIDATE_AT) : null;
    return roadId && at ? [{ key: `cand:${roadId}`, at, roadId, gain: group.resolvesRoadIds.length }] : [];
  });
  // Boundary flows are inputs typed by the user, so showing them is honest in every mode.
  const boundaries: BoundaryItem[] = document.network.junctions.flatMap(junction => {
    const at = document.layout.geo[junction.id];
    if (!at) return [];
    const items: BoundaryItem[] = [];
    if (junction.externalInflow > 0) items.push({ key: `in:${junction.id}`, at, dir: 'IN', value: junction.externalInflow });
    if (junction.externalOutflow > 0) items.push({ key: `out:${junction.id}`, at, dir: 'OUT', value: junction.externalOutflow });
    return items;
  });
  const bengaluru = geographic && !document.place?.fictional && Boolean(document.place?.region.startsWith('Bengaluru'));
  const districts: DistrictItem[] = bengaluru
    ? BENGALURU_DISTRICTS.map(({ name, at }) => ({ key: `district:${name}`, at, name })) : [];
  return { chips, sensors, candidates, boundaries, districts };
}

function inFocus(focus: LedgerFocus, status: LookStatus) {
  if (!focus) return true;
  if (focus === 'inferred') return status === 'inferred' || status === 'forced';
  return status === focus;
}

/** Live values the per-frame placer reads without re-subscribing to the map. */
interface Latest {
  model: LabelModel;
  flag: FlagItem | null;
  hover: RoadId | null;
  showValues: boolean;
  showDistricts: boolean;
}

/** World-anchored DOM labels over the map (handoff §6.4). Mounted by MapCanvas once the map has loaded. */
export function WorldLabels({ map }: { map: MapLibreMap }) {
  const { state, derived, dispatch } = useStudio();
  const { document, mode, selection, hover, layers, focus } = state;
  const rootRef = useRef<HTMLDivElement>(null);
  const flagRef = useRef<HTMLDivElement>(null);
  const leaderRef = useRef<HTMLSpanElement>(null);
  const flagBoxRef = useRef<HTMLDivElement>(null);
  const connectorRef = useRef<SVGPathElement>(null);
  const connectorDotRef = useRef<SVGCircleElement>(null);
  const nodes = useRef(new Map<string, HTMLElement>());
  const sizes = useRef(new Map<string, { w: number; h: number }>());

  const model = useMemo(() => buildModel(document, derived, mode), [document, derived, mode]);
  const flag = useMemo<FlagItem | null>(() => {
    if (selection?.kind !== 'road') return null;
    const road = document.network.roads.find(({ id }) => id === selection.id);
    const path = road ? roadPath(document, road.id) : null;
    const at = path ? pointAlong(path, 0.5) : null;
    if (!road || !at) return null;
    return { roadId: road.id, at, look: roadLook(derived, mode, road.id), name: roadLabel(document, road.id),
      from: road.sourceId, to: road.targetId };
  }, [document, derived, mode, selection]);

  const latest = useRef<Latest>({ model, flag, hover, showValues: layers.values, showDistricts: layers.districts });

  // After each React render: refresh the live inputs, measure label boxes once, and re-place.
  useLayoutEffect(() => {
    latest.current = { model, flag, hover, showValues: layers.values, showDistricts: layers.districts };
    for (const [key, node] of nodes.current) sizes.current.set(key, { w: node.offsetWidth, h: node.offsetHeight });
    if (flagBoxRef.current) sizes.current.set('flag', { w: flagBoxRef.current.offsetWidth, h: flagBoxRef.current.offsetHeight });
    map.triggerRepaint();
  });

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    // Reserved rects (shell and panel mark floating chrome with data-label-reserve) are cached and
    // refreshed on resize, DOM changes or at most every 250 ms, never measured on every frame.
    let reserved: Rect[] = [];
    let panel: Rect | null = null;
    let measuredAt = -Infinity;
    let dirty = true;
    let originTop = 0;
    const markDirty = () => {
      dirty = true;
      map.triggerRepaint();
    };
    const refreshReserved = (now: number) => {
      if (!dirty && now - measuredAt < RESERVE_REFRESH_MS) return;
      dirty = false;
      measuredAt = now;
      const origin = root.getBoundingClientRect();
      originTop = origin.top;
      const local = (element: Element): Rect => {
        const box = element.getBoundingClientRect();
        return [box.left - origin.left, box.top - origin.top, box.width, box.height];
      };
      reserved = [...window.document.querySelectorAll('[data-label-reserve]')]
        .filter(element => !root.contains(element))
        .map(local)
        .filter(([, , w, h]) => w > 0 && h > 0)
        .map(([x, y, w, h]) => [x - 6, y - 6, w + 12, h + 12] as const);
      const panelElement = window.document.querySelector('[data-context-panel]');
      panel = panelElement ? local(panelElement) : null;
    };
    const observer = new MutationObserver(markDirty);
    observer.observe(window.document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-label-reserve', 'class', 'hidden'] });
    window.addEventListener('resize', markDirty);

    const place = () => {
      const { model: m, flag: f, hover: hovered, showValues, showDistricts } = latest.current;
      const width = root.clientWidth;
      const height = root.clientHeight;
      refreshReserved(performance.now());
      const space = new ReservedSpace();
      for (const rect of reserved) space.reserve(rect);
      // The top bar ends at 62 px in the viewport; convert to layer coordinates.
      const topLimit = Math.max(8, TOP_LIMIT - originTop);
      const project = (at: LngLat) => {
        const p = map.project([at[0], at[1]]);
        const ok = Number.isFinite(p.x) && Number.isFinite(p.y) && p.x > -200 && p.x < width + 200 && p.y > -200 && p.y < height + 200;
        return { x: p.x, y: p.y, ok };
      };
      const size = (key: string, w: number, h: number) => sizes.current.get(key) ?? { w, h };
      const put = (element: HTMLElement | null | undefined, x: number, y: number, show: boolean) => {
        if (!element) return;
        element.style.transform = show ? `translate(${Math.round(x)}px,${Math.round(y)}px)` : HIDDEN;
      };
      const onScreen = ([x, y, w, h]: Rect) => x >= 0 && y >= topLimit && x + w <= width && y + h <= height;

      // 1. Road flag for the selected road, with leader and connector to the panel.
      const flagElement = flagRef.current;
      const box = flagBoxRef.current;
      const leader = leaderRef.current;
      const connector = connectorRef.current;
      const dot = connectorDotRef.current;
      let flagRect: Rect | null = null;
      if (f && flagElement && box && leader) {
        const p = project(f.at);
        const { h: boxH } = size('flag', FLAG_WIDTH, 130);
        const above = Math.max(LEADER_MIN, Math.min(LEADER_MAX, p.y - 64 - boxH - 8));
        const candidates: [dir: 'up' | 'down', length: number, offsetX: number][] = [
          ['up', above, 0], ['up', above, -FLAG_WIDTH], ['down', 40, 0], ['down', 40, -FLAG_WIDTH],
          ['up', LEADER_MAX, 0], ['up', LEADER_MAX, -FLAG_WIDTH],
        ];
        if (p.ok) {
          for (const [dir, length, offsetX] of candidates) {
            const top = dir === 'up' ? -length - boxH : length;
            const bx = p.x + offsetX;
            const by = p.y + top;
            if (bx < 8 || bx + FLAG_WIDTH > width - 8 || by < topLimit || by + boxH > height - 8) continue;
            if (space.hits([bx - 4, by - 4, FLAG_WIDTH + 8, boxH + 8])) continue;
            box.style.left = `${offsetX}px`;
            box.style.top = `${top}px`;
            leader.style.top = `${dir === 'up' ? -length : 0}px`;
            leader.style.height = `${length}px`;
            flagRect = [bx, by, FLAG_WIDTH, boxH];
            space.reserve([bx - 6, by - 6, FLAG_WIDTH + 12, boxH + 12]);
            break;
          }
        }
        if (flagRect) put(flagElement, p.x, p.y, true);
        else if (p.ok && p.x > 0 && p.y > topLimit && p.x < width && p.y < height) {
          // Nothing fits: show only the 8 px pin.
          leader.style.height = '0px';
          box.style.top = '-9999px';
          put(flagElement, p.x, p.y, true);
        } else put(flagElement, 0, 0, false);
      } else put(flagElement, 0, 0, false);

      if (connector && dot) {
        const x1 = flagRect ? flagRect[0] + FLAG_WIDTH : 0;
        const y1 = flagRect ? flagRect[1] + 10 : 0;
        const x2 = panel ? panel[0] : 0;
        const y2 = panel ? panel[1] + 20 : 0;
        if (flagRect && panel && width >= 900 && x2 > x1 + 8 && y1 > topLimit) {
          const mx = x1 + Math.max(16, (x2 - x1) * 0.5);
          connector.setAttribute('d', `M${x1} ${y1}L${mx} ${y1}L${mx} ${y2}L${x2} ${y2}`);
          dot.setAttribute('cx', String(x2));
          dot.setAttribute('cy', String(y2));
        } else {
          connector.setAttribute('d', '');
          dot.setAttribute('cx', '-99');
        }
      }

      // 2. Sensor flags: the stem's foot sits on the road.
      for (const sensor of m.sensors) {
        const element = nodes.current.get(sensor.key);
        const p = project(sensor.at);
        const { w, h } = size(sensor.key, 56, 44);
        const rect: Rect = [p.x - 2, p.y - h - 2, w + 4, h + 2];
        const ok = p.ok && onScreen(rect) && !space.hits(rect);
        put(element, p.x, p.y - h, ok);
        if (ok) space.reserve(rect);
      }

      // 3. Discover candidate tags.
      for (const candidate of m.candidates) {
        const element = nodes.current.get(candidate.key);
        const p = project(candidate.at);
        const { w, h } = size(candidate.key, 130, 56);
        const rect: Rect = [p.x - 2, p.y - h - 2, w + 4, h + 2];
        const ok = p.ok && onScreen(rect) && !space.hits(rect);
        put(element, p.x, p.y - h, ok);
        if (ok) space.reserve(rect);
      }

      // 4. Road chips: hovered first, then unresolved, then the rest. The selected road has its flag.
      const order = [...m.chips].sort((a, b) =>
        Number(b.roadId === hovered) - Number(a.roadId === hovered)
        || Number(b.look.status === 'unresolved') - Number(a.look.status === 'unresolved'));
      for (const chip of order) {
        const element = nodes.current.get(chip.key);
        if (!showValues || chip.roadId === f?.roadId) {
          put(element, 0, 0, false);
          continue;
        }
        const p = project(chip.at);
        const { w, h } = size(chip.key, 70, 20);
        const x = p.x - w / 2;
        const y = p.y - h / 2;
        const rect: Rect = [x - 3, y - 3, w + 6, h + 6];
        const ok = p.ok && onScreen([x, y, w, h]) && !space.hits(rect);
        put(element, x, y, ok);
        if (ok) space.reserve(rect);
      }

      // 5. Boundary tags, lifted off the junction so they don't sit on its chips.
      for (const boundary of m.boundaries) {
        const element = nodes.current.get(boundary.key);
        const p = project(boundary.at);
        const { w, h } = size(boundary.key, 90, 20);
        const x = p.x - w / 2;
        const y = p.y - h / 2 + (boundary.dir === 'IN' ? -28 : 28);
        const rect: Rect = [x, y, w, h];
        const ok = p.ok && onScreen(rect) && !space.hits(rect);
        put(element, x, y, ok);
        if (ok) space.reserve(rect);
      }

      // 6. District names, last and never reserving space.
      for (const district of m.districts) {
        const element = nodes.current.get(district.key);
        const p = project(district.at);
        const { w, h } = size(district.key, 100, 14);
        const rect: Rect = [p.x - w / 2, p.y - h / 2, w, h];
        const ok = showDistricts && p.ok && onScreen(rect) && !space.hits(rect);
        put(element, rect[0], rect[1], ok);
      }
    };

    map.on('render', place);
    map.triggerRepaint();
    return () => {
      map.off('render', place);
      observer.disconnect();
      window.removeEventListener('resize', markDirty);
    };
  }, [map]);

  const register = (key: string) => (element: HTMLElement | null) => {
    if (element) nodes.current.set(key, element);
    else {
      nodes.current.delete(key);
      sizes.current.delete(key);
    }
  };
  const selectRoad = (roadId: RoadId) => dispatch({ type: 'select', selection: { kind: 'road', id: roadId } });
  const hoverRoad = (roadId: RoadId | null) => dispatch({ type: 'hover', roadId });
  const tone = (status: LookStatus) => ({ '--tone': LOOK_STYLE[status].color }) as CSSProperties;
  const flagStyle = flag ? LOOK_STYLE[flag.look.status] : null;
  const flagValue = flag && shownValue(flag.look) ? `${shownValue(flag.look)} veh/h` : 'unknown';

  return (
    <div ref={rootRef} className={styles.root} data-component="WorldLabels">
      <svg className={styles.connector} aria-hidden="true" style={flag ? tone(flag.look.status) : undefined}>
        <path ref={connectorRef} d="" />
        <circle ref={connectorDotRef} r="3" cx="-99" cy="-99" />
      </svg>

      {model.districts.map(district => (
        <div key={district.key} ref={register(district.key)} className={styles.district} aria-hidden="true">{district.name}</div>
      ))}

      {model.boundaries.map(boundary => (
        <div key={boundary.key} ref={register(boundary.key)} className={styles.boundary} aria-hidden="true">
          <span className={styles.muted}>{boundary.dir}</span>{formatFlow(boundary.value)}<span className={styles.muted}>veh/h</span>
        </div>
      ))}

      {model.chips.map(chip => {
        const glyph = LOOK_STYLE[chip.look.status].glyph;
        const { value } = chip;
        return (
          <button
            key={chip.key} ref={register(chip.key)} type="button" tabIndex={-1} className={styles.chip}
            style={tone(chip.look.status)} data-status={chip.look.status} data-lost={chip.look.lost || undefined}
            data-hovered={hover === chip.roadId || undefined} data-dim={!inFocus(focus, chip.look.status) || undefined}
            data-road-chip={chip.roadId} aria-label={`${chip.roadId}: ${LOOK_STYLE[chip.look.status].label}${value ? ` ${value} vehicles per hour` : ''}`}
            onClick={() => selectRoad(chip.roadId)}
            onMouseEnter={() => hoverRoad(chip.roadId)} onMouseLeave={() => hoverRoad(null)}
          >
            <span className={styles.glyph}>{glyph}</span>{' '}<span className={styles.chipId}>{chip.roadId}</span>
            {value && <>{' '}<span className={styles.chipValue}>{value}</span></>}
          </button>
        );
      })}

      {model.sensors.map(sensor => (
        <button
          key={sensor.key} ref={register(sensor.key)} type="button" tabIndex={-1} className={styles.sensor}
          data-enabled={sensor.enabled} aria-label={`Sensor ${sensor.sensorId} on ${sensor.roadId}, ${sensor.enabled ? 'online' : 'offline'}`}
          onClick={() => {
            if (mode === 'blackout') dispatch({ type: 'set-measurement-enabled', roadId: sensor.roadId, enabled: !sensor.enabled });
            selectRoad(sensor.roadId);
          }}
          onMouseEnter={() => hoverRoad(sensor.roadId)} onMouseLeave={() => hoverRoad(null)}
        >
          <span className={styles.sensorTag}>
            {`S-${sensor.roadId}`}{!sensor.enabled && <span className={styles.offline}> OFFLINE</span>}
          </span>
          <span className={styles.stem} />
        </button>
      ))}

      {model.candidates.map(candidate => (
        <button
          key={candidate.key} ref={register(candidate.key)} type="button" tabIndex={-1} className={styles.candidate}
          aria-label={`Suggested sensor location on ${candidate.roadId}: would determine ${candidate.gain} roads`}
          onClick={() => selectRoad(candidate.roadId)}
          onMouseEnter={() => hoverRoad(candidate.roadId)} onMouseLeave={() => hoverRoad(null)}
        >
          <span className={styles.candidateTag}>
            <span className={styles.muted}>MEASURE HERE · {candidate.roadId}</span>
            <span>+{candidate.gain} {candidate.gain === 1 ? 'road' : 'roads'}</span>
          </span>
          <span className={styles.candidateStem} />
        </button>
      ))}

      <div ref={flagRef} className={styles.flag} data-component="RoadFlag" hidden={!flag}
        style={flag ? tone(flag.look.status) : undefined}>
        <span className={styles.pin} />
        <span ref={leaderRef} className={styles.leader} />
        <div ref={flagBoxRef} className={styles.flagBox}>
          {flag && flagStyle && (
            <>
              <div className={styles.flagStatus}>{flagStyle.label.toUpperCase()}</div>
              <div className={styles.flagBody}>
                <span className={styles.flagName}>{flag.name}</span>
                <div className={styles.flagRows}>
                  <span>ID</span><span className={styles.flagInk}>{flag.roadId}</span>
                  <span>VALUE</span><span className={styles.flagTone}>{flagValue}</span>
                  <span>FLOW</span><span className={styles.flagInk2}>{`${flag.from} → ${flag.to}`}</span>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
