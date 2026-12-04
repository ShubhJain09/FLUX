import type { Junction, JunctionId, Road, RoadId, Sensor } from '../../../core/index';
import {
  measurementSensorId, SCHEMATIC_SIZE, type LngLat, type SchematicPoint, type StudioDocument,
} from './document';

/**
 * Linear frame shared by both views so a junction placed in one view has a sensible position in
 * the other. It covers Bengaluru's central business district.
 */
export const GEO_FRAME = { west: 77.592, east: 77.620, north: 12.9845, south: 12.9665 } as const;

export function schematicToGeo({ x, y }: SchematicPoint): LngLat {
  return [
    GEO_FRAME.west + (x / SCHEMATIC_SIZE.width) * (GEO_FRAME.east - GEO_FRAME.west),
    GEO_FRAME.north - (y / SCHEMATIC_SIZE.height) * (GEO_FRAME.north - GEO_FRAME.south),
  ];
}

export function geoToSchematic([lng, lat]: LngLat): SchematicPoint {
  return {
    x: Math.round(((lng - GEO_FRAME.west) / (GEO_FRAME.east - GEO_FRAME.west)) * SCHEMATIC_SIZE.width),
    y: Math.round(((GEO_FRAME.north - lat) / (GEO_FRAME.north - GEO_FRAME.south)) * SCHEMATIC_SIZE.height),
  };
}

export type EditorAction =
  | { type: 'load'; document: StudioDocument }
  | { type: 'add-junction'; at: { geo: LngLat } | { schematic: SchematicPoint } }
  | { type: 'move-junction'; id: JunctionId; to: { geo: LngLat } | { schematic: SchematicPoint } }
  | { type: 'update-junction'; id: JunctionId; name?: string; externalInflow?: number; externalOutflow?: number }
  | { type: 'delete-junction'; id: JunctionId }
  | { type: 'add-road'; sourceId: JunctionId; targetId: JunctionId }
  | { type: 'reverse-road'; id: RoadId }
  | { type: 'rename-road'; id: RoadId; label: string }
  | { type: 'delete-road'; id: RoadId }
  /** A null value removes the reading entirely. User-entered readings are not synthetic. */
  | { type: 'set-measurement'; roadId: RoadId; value: number | null }
  /** Switching a reading off keeps its last value for restoration (sensor blackout). */
  | { type: 'set-measurement-enabled'; roadId: RoadId; enabled: boolean };

/** Studio accepts finite, non-negative vehicles/hour. The engine re-validates independently. */
export function isValidFlow(value: number) {
  return Number.isFinite(value) && value >= 0;
}

function nextId(prefix: string, taken: readonly { id: string }[]) {
  const used = new Set(taken.map(({ id }) => id));
  for (let index = 1; ; index++) {
    const candidate = `${prefix}${index}`;
    if (!used.has(candidate)) return candidate;
  }
}

function withoutKeys<T>(record: Readonly<Record<string, T>>, keys: readonly string[]) {
  return Object.fromEntries(Object.entries(record).filter(([key]) => !keys.includes(key)));
}

function placement(at: { geo: LngLat } | { schematic: SchematicPoint }) {
  return 'geo' in at
    ? { geo: at.geo, schematic: geoToSchematic(at.geo) }
    : { geo: schematicToGeo(at.schematic), schematic: at.schematic };
}

export function editDocument(document: StudioDocument, action: EditorAction): StudioDocument {
  const { network, layout } = document;
  switch (action.type) {
    case 'load':
      return action.document;

    case 'add-junction': {
      const id = nextId('J', network.junctions);
      const junction: Junction = { id, name: `Junction ${id.slice(1)}`, externalInflow: 0, externalOutflow: 0 };
      const { geo, schematic } = placement(action.at);
      return {
        ...document,
        network: { ...network, junctions: [...network.junctions, junction] },
        layout: { geo: { ...layout.geo, [id]: geo }, schematic: { ...layout.schematic, [id]: schematic } },
      };
    }

    case 'move-junction': {
      if (!network.junctions.some(({ id }) => id === action.id)) return document;
      const { geo, schematic } = placement(action.to);
      // Moving in one view keeps the other view's hand-tuned position; only the edited view changes.
      const moved = 'geo' in action.to
        ? { geo: { ...layout.geo, [action.id]: geo }, schematic: layout.schematic }
        : { geo: layout.geo, schematic: { ...layout.schematic, [action.id]: schematic } };
      // Curated street geometry no longer matches a moved junction, so attached roads fall back to segments.
      const detached = network.roads.filter(road => road.sourceId === action.id || road.targetId === action.id)
        .map(({ id }) => id);
      return { ...document, layout: moved, roadGeometry: 'geo' in action.to
        ? withoutKeys(document.roadGeometry, detached) : document.roadGeometry };
    }

    case 'update-junction': {
      const flows = [action.externalInflow, action.externalOutflow].filter(value => value !== undefined);
      if (flows.some(value => !isValidFlow(value))) return document;
      return { ...document, network: { ...network, junctions: network.junctions.map(junction => junction.id !== action.id
        ? junction : {
          ...junction,
          name: action.name?.trim() || junction.name,
          externalInflow: action.externalInflow ?? junction.externalInflow,
          externalOutflow: action.externalOutflow ?? junction.externalOutflow,
        }) } };
    }

    case 'delete-junction': {
      const removedRoads = network.roads.filter(road => road.sourceId === action.id || road.targetId === action.id)
        .map(({ id }) => id);
      return {
        ...document,
        network: {
          ...network,
          junctions: network.junctions.filter(({ id }) => id !== action.id),
          roads: network.roads.filter(({ id }) => !removedRoads.includes(id)),
          sensors: (network.sensors ?? []).filter(({ roadId }) => !removedRoads.includes(roadId)),
        },
        layout: { geo: withoutKeys(layout.geo, [action.id]), schematic: withoutKeys(layout.schematic, [action.id]) },
        roadGeometry: withoutKeys(document.roadGeometry, removedRoads),
        roadLabels: withoutKeys(document.roadLabels, removedRoads),
      };
    }

    case 'add-road': {
      const ids = network.junctions.map(({ id }) => id);
      if (action.sourceId === action.targetId || !ids.includes(action.sourceId) || !ids.includes(action.targetId)) {
        return document;
      }
      const id = nextId('r', network.roads);
      const road: Road = { id, sourceId: action.sourceId, targetId: action.targetId, measuredFlow: null };
      return { ...document, network: { ...network, roads: [...network.roads, road] } };
    }

    case 'reverse-road': {
      const geometry = document.roadGeometry[action.id];
      return {
        ...document,
        network: { ...network, roads: network.roads.map(road => road.id !== action.id
          ? road : { ...road, sourceId: road.targetId, targetId: road.sourceId }) },
        roadGeometry: geometry ? { ...document.roadGeometry, [action.id]: geometry.toReversed() } : document.roadGeometry,
      };
    }

    case 'rename-road': {
      const label = action.label.trim();
      return label ? { ...document, roadLabels: { ...document.roadLabels, [action.id]: label } } : document;
    }

    case 'delete-road':
      return {
        ...document,
        network: {
          ...network,
          roads: network.roads.filter(({ id }) => id !== action.id),
          sensors: (network.sensors ?? []).filter(({ roadId }) => roadId !== action.id),
        },
        roadGeometry: withoutKeys(document.roadGeometry, [action.id]),
        roadLabels: withoutKeys(document.roadLabels, [action.id]),
      };

    case 'set-measurement': {
      if (!network.roads.some(({ id }) => id === action.roadId)) return document;
      if (action.value !== null && !isValidFlow(action.value)) return document;
      const others = (network.sensors ?? []).filter(({ roadId }) => roadId !== action.roadId);
      const sensors: Sensor[] = action.value === null ? others : [...others, {
        id: measurementSensorId(action.roadId), roadId: action.roadId, enabled: true, reading: action.value, synthetic: false,
      }];
      return { ...document, network: { ...network, sensors } };
    }

    case 'set-measurement-enabled':
      return { ...document, network: { ...network, sensors: (network.sensors ?? []).map(sensor =>
        sensor.roadId === action.roadId ? { ...sensor, enabled: action.enabled } : sensor) } };
  }
}
