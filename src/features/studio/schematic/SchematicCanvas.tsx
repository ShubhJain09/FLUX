import { useMemo, useRef, type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent, type RefObject } from 'react';
import type { Junction, JunctionId, Road } from '../../../core/index';
import { junctionName, roadMeasurement, SCHEMATIC_SIZE, type SchematicPoint } from '../model/document';
import { selectionFocus } from '../state/focus';
import { LOOK_STYLE, roadLook, type LookStatus, type RoadLook } from '../state/look';
import { useStudio } from '../state/StudioStore';
import { clampToCanvas, layoutRoads, outwardDirection, type RoadShape } from './geometry';
import styles from './SchematicCanvas.module.css';

const { width: WIDTH, height: HEIGHT } = SCHEMATIC_SIZE;
const GRID = 40;
const NODE_RADIUS = 13;
const KEY_STEP = 10;
/** Grid drawn beyond the viewBox so the canvas still reads as a plane around the letterboxed network. */
const GRID_BLEED = 2400;

const tone = (status: LookStatus) => ({ '--tone': LOOK_STYLE[status].color }) as CSSProperties;

/**
 * Value text for a road label. The status comes from roadLook (shared with the map and ledger);
 * unresolved and unsolved roads never show a number.
 */
function labelValue(look: RoadLook, engineLabel: string | undefined) {
  return look.status === 'unresolved' || look.status === 'unsolved' ? '?' : engineLabel ?? '?';
}

/** Converts a pointer position to viewBox coordinates, independent of letterboxing and zoom. */
function toSchematic(svg: SVGSVGElement, clientX: number, clientY: number): SchematicPoint | null {
  const matrix = svg.getScreenCTM();
  if (!matrix) return null;
  const point = new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse());
  return { x: point.x, y: point.y };
}

export function SchematicCanvas() {
  const { state, derived, dispatch } = useStudio();
  const { document, tool, selection, pendingRoadSource, mode, hover } = state;
  const { junctions, roads } = document.network;
  const positions = document.layout.schematic;
  const svgRef = useRef<SVGSVGElement>(null);

  const shapes = useMemo(() => layoutRoads(roads, positions), [roads, positions]);
  const focus = useMemo(() => selectionFocus(document, derived, selection), [document, derived, selection]);
  // As on the map, suggestions appear only in Discover: one road per group of equivalent locations.
  const candidates = useMemo(() => new Set(mode === 'discover'
    ? derived.discover.groups.flatMap(({ roadIds }) => roadIds.slice(0, 1)) : []), [derived.discover.groups, mode]);
  const roadById = useMemo(() => new Map(roads.map(road => [road.id, road])), [roads]);
  const hasSelection = selection !== null;

  function onBackgroundClick(event: MouseEvent<SVGSVGElement>) {
    // Roads and junctions stop propagation, so anything reaching here is empty canvas.
    if (tool === 'add-junction' && svgRef.current) {
      const point = toSchematic(svgRef.current, event.clientX, event.clientY);
      if (point) dispatch({ type: 'add-junction', at: { schematic: clampToCanvas(point) } });
      return;
    }
    dispatch({ type: 'select', selection: null });
  }

  return (
    <div className={styles.root} data-component="SchematicCanvas" data-tool={tool}>
      <svg
        ref={svgRef} className={styles.svg} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="xMidYMid meet"
        role="group" aria-label="Schematic of the road network" onClick={onBackgroundClick}
      >
        <defs>
          <pattern id="schematic-grid" width={GRID} height={GRID} patternUnits="userSpaceOnUse">
            <path d={`M${GRID} 0H0V${GRID}`} className={styles.gridLine} />
          </pattern>
        </defs>
        <rect x={-GRID_BLEED} y={-GRID_BLEED} width={WIDTH + 2 * GRID_BLEED} height={HEIGHT + 2 * GRID_BLEED} fill="url(#schematic-grid)" />

        <g>
          {shapes.map(shape => {
            const road = roadById.get(shape.id)!;
            const emphasis = focus.selected === shape.id ? 'selected'
              : focus.related.has(shape.id) ? 'related' : hasSelection ? 'dim' : 'normal';
            return (
              <RoadMark key={shape.id} road={road} shape={shape} emphasis={emphasis} suggested={candidates.has(shape.id)}
                look={roadLook(derived, mode, shape.id)} hovered={hover === shape.id} />
            );
          })}
        </g>

        <g aria-hidden="true" className={styles.labels}>
          {shapes.map(shape => {
            const look = roadLook(derived, mode, shape.id);
            const dim = hasSelection && focus.selected !== shape.id && !focus.related.has(shape.id);
            return (
              <text key={shape.id} x={shape.labelAt.x} y={shape.labelAt.y} className={styles.roadLabel}
                data-status={look.status} style={tone(look.status)} data-dim={dim || undefined}
                data-hovered={hover === shape.id || undefined}>
                {`${shape.id} · ${labelValue(look, derived.roadById[shape.id]?.label)}`}
              </text>
            );
          })}
        </g>

        <g>
          {junctions.map(junction => positions[junction.id] && (
            <JunctionMark
              key={junction.id} junction={junction} at={positions[junction.id]!} roads={roads} positions={positions}
              selected={selection?.kind === 'junction' && selection.id === junction.id}
              pending={pendingRoadSource === junction.id}
              dim={hasSelection && !(selection.kind === 'junction' && selection.id === junction.id)
                && !roads.some(road => (focus.selected === road.id || focus.related.has(road.id))
                  && (road.sourceId === junction.id || road.targetId === junction.id))}
              svgRef={svgRef}
            />
          ))}
        </g>
      </svg>

      {junctions.length === 0 && (
        <p className={styles.empty}>
          Empty network. Choose <strong>Add junction</strong> in the builder and click here to place one.
        </p>
      )}
      {tool !== 'select' && (
        <p className={styles.toolNote} role="status">
          {tool === 'add-junction' ? 'Click to place a junction.'
            : pendingRoadSource ? `From ${junctionName(document, pendingRoadSource)}: pick the destination.`
              : 'Pick the source junction.'}
        </p>
      )}
      <p className={styles.note}>Flow animation is illustrative.</p>
    </div>
  );
}

type Emphasis = 'selected' | 'related' | 'dim' | 'normal';

function RoadMark({ road, shape, emphasis, suggested, look, hovered }: {
  road: Road; shape: RoadShape; emphasis: Emphasis; suggested: boolean; look: RoadLook; hovered: boolean;
}) {
  const { state, derived, dispatch } = useStudio();
  const view = derived.roadById[road.id];
  const sensor = roadMeasurement(state.document, road.id);
  const shown = labelValue(look, view?.label);
  const value = look.status === 'measured' || look.status === 'inferred' ? look.value : null;
  // Illustrative only: faster dashes for heavier flow. Only on determined, consistent roads.
  const animated = value !== null && value > 0;
  const duration = animated ? Math.max(.7, 2.6 - value / 450) : 0;
  const sensorState = !sensor || sensor.reading === null ? null : sensor.enabled ? 'online' : 'offline';

  const select = () => dispatch({ type: 'select', selection: { kind: 'road', id: road.id } });
  const name = `Road ${road.id} from ${junctionName(state.document, road.sourceId)} to ${junctionName(state.document, road.targetId)}, `
    + `${LOOK_STYLE[look.status].label.toLowerCase()}, ${shown === '?' ? 'flow unknown' : `${shown} vehicles per hour`}`
    + (sensorState === 'offline' ? `, sensor offline, last reading ${sensor!.reading}` : '')
    + (suggested ? ', suggested sensor location' : '');

  return (
    <g
      className={styles.road} data-status={look.status} data-lost={look.lost || undefined} data-emphasis={emphasis}
      data-hovered={hovered || undefined} style={tone(look.status)}
      onMouseEnter={() => dispatch({ type: 'hover', roadId: road.id })}
      onMouseLeave={() => dispatch({ type: 'hover', roadId: null })}
      role="button" tabIndex={0} aria-label={name} aria-pressed={emphasis === 'selected'}
      onClick={event => {
        event.stopPropagation();
        select();
      }}
      onKeyDown={event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          select();
        }
      }}
    >
      <path d={shape.d} className={styles.roadHit} />
      {emphasis === 'selected' && <path d={shape.d} className={styles.roadOutline} />}
      <path d={shape.d} className={styles.roadCasing} />
      <path d={shape.d} className={styles.roadRibbon} />
      {(look.status === 'inferred' || look.status === 'forced') && <path d={shape.d} className={styles.roadCentre} />}
      {animated && <path d={shape.d} className={styles.roadFlow} style={{ animationDuration: `${duration}s` }} />}
      <path
        d="M-9 -9L9 0L-9 9Z" className={styles.arrow}
        transform={`translate(${shape.mid.x} ${shape.mid.y}) rotate(${shape.angle})`}
      />
      {sensorState && (
        <circle cx={shape.sensorAt.x} cy={shape.sensorAt.y} r={6.5} className={styles.sensor} data-state={sensorState} />
      )}
      {suggested && !sensorState && (
        <g className={styles.suggested}>
          <circle cx={shape.sensorAt.x} cy={shape.sensorAt.y} r={11} />
          <text x={shape.sensorAt.x} y={shape.sensorAt.y + 27}>measure here</text>
        </g>
      )}
    </g>
  );
}

function JunctionMark({ junction, at, roads, positions, selected, pending, dim, svgRef }: {
  junction: Junction; at: SchematicPoint; roads: readonly Road[];
  positions: Readonly<Record<JunctionId, SchematicPoint>>;
  selected: boolean; pending: boolean; dim: boolean;
  svgRef: RefObject<SVGSVGElement | null>;
}) {
  const { state, dispatch } = useStudio();
  const drag = useRef<{ pointerId: number; dx: number; dy: number; moved: boolean } | null>(null);
  const { id, name, externalInflow, externalOutflow } = junction;
  const out = outwardDirection(id, roads, positions);

  function activate() {
    if (state.tool === 'add-road') dispatch({ type: 'pick-road-endpoint', junctionId: id });
    else dispatch({ type: 'select', selection: { kind: 'junction', id } });
  }

  function onPointerDown(event: PointerEvent<SVGGElement>) {
    event.stopPropagation();
    if (state.tool !== 'select' || event.button !== 0 || !svgRef.current) return;
    const point = toSchematic(svgRef.current, event.clientX, event.clientY);
    if (!point) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { pointerId: event.pointerId, dx: at.x - point.x, dy: at.y - point.y, moved: false };
    dispatch({ type: 'select', selection: { kind: 'junction', id } });
  }

  function onPointerMove(event: PointerEvent<SVGGElement>) {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId || !svgRef.current) return;
    const point = toSchematic(svgRef.current, event.clientX, event.clientY);
    if (!point) return;
    const to = clampToCanvas({ x: point.x + current.dx, y: point.y + current.dy });
    if (to.x === at.x && to.y === at.y) return;
    current.moved = true;
    dispatch({ type: 'move-junction', id, to: { schematic: to } });
  }

  function endDrag(event: PointerEvent<SVGGElement>) {
    if (drag.current?.pointerId !== event.pointerId) return;
    drag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }

  function onKeyDown(event: KeyboardEvent<SVGGElement>) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      activate();
      return;
    }
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!step) return;
    event.preventDefault();
    dispatch({ type: 'move-junction', id, to: { schematic: clampToCanvas({ x: at.x + step[0]! * KEY_STEP, y: at.y + step[1]! * KEY_STEP }) } });
    if (!selected) dispatch({ type: 'select', selection: { kind: 'junction', id } });
  }

  const flows = [
    externalInflow > 0 ? `inflow ${externalInflow}` : null,
    externalOutflow > 0 ? `outflow ${externalOutflow}` : null,
  ].filter(Boolean).join(', ');
  const label = `Junction ${name}${flows ? `, ${flows} vehicles per hour` : ''}${pending ? ', source of the new road' : ''}. `
    + 'Arrow keys move it.';

  // Boundary arrows sit outside the network; with both present they splay apart by ±25°.
  const both = externalInflow > 0 && externalOutflow > 0;
  const rotate = (angle: number) => {
    const radians = (angle * Math.PI) / 180;
    return { x: out.x * Math.cos(radians) - out.y * Math.sin(radians), y: out.x * Math.sin(radians) + out.y * Math.cos(radians) };
  };

  return (
    <g
      className={styles.junction} data-selected={selected || undefined} data-pending={pending || undefined}
      data-dim={dim || undefined} role="button" tabIndex={0} aria-label={label} aria-pressed={selected}
      onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={endDrag} onPointerCancel={endDrag}
      onClick={event => {
        event.stopPropagation();
        if (state.tool !== 'select') activate();
      }}
      onKeyDown={onKeyDown}
    >
      {externalInflow > 0 && <BoundaryArrow at={at} direction={rotate(both ? -25 : 0)} kind="in" value={externalInflow} />}
      {externalOutflow > 0 && <BoundaryArrow at={at} direction={rotate(both ? 25 : 0)} kind="out" value={externalOutflow} />}
      <circle cx={at.x} cy={at.y} r={NODE_RADIUS + 9} className={styles.nodeHalo} />
      <circle cx={at.x} cy={at.y} r={NODE_RADIUS} className={styles.node} />
      <text x={at.x} y={at.y + NODE_RADIUS + 22} className={styles.nodeName}>{name}</text>
    </g>
  );
}

function BoundaryArrow({ at, direction, kind, value }: {
  at: SchematicPoint; direction: SchematicPoint; kind: 'in' | 'out'; value: number;
}) {
  const near = { x: at.x + direction.x * (NODE_RADIUS + 8), y: at.y + direction.y * (NODE_RADIUS + 8) };
  const far = { x: at.x + direction.x * 78, y: at.y + direction.y * 78 };
  const [from, to] = kind === 'in' ? [far, near] : [near, far];
  const angle = (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
  // Value sits beside the arrow's middle, on the side away from the node's name, so it never leaves the canvas.
  const text = { x: at.x + direction.x * 50, y: at.y + direction.y * 50 - 14 };
  return (
    <g className={styles.boundary} aria-hidden="true">
      <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} />
      <path d="M-7 -6L3 0L-7 6" transform={`translate(${to.x} ${to.y}) rotate(${angle})`} />
      <text x={text.x} y={text.y} textAnchor="middle">
        {kind} {value}
      </text>
    </g>
  );
}
