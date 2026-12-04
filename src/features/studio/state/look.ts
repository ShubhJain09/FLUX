import type { RoadId } from '../../../core/index';
import type { StudioMode } from './StudioStore';
import type { StudioDerived } from './studioView';

/**
 * Status vocabulary of the approved Studio (handoff §2). Every view (map, labels, ledger, panel,
 * schematic) reads a road's look from here so they can never disagree.
 */
export type LookStatus = 'measured' | 'inferred' | 'forced' | 'unresolved' | 'conflict' | 'infeasible' | 'unsolved';

export interface RoadLook {
  status: LookStatus;
  /** Only when the engine determined it. Unresolved, unsolved and inconsistent roads are null. */
  value: number | null;
  /** Determined with every sensor on, but not now (Blackout). */
  lost: boolean;
}

export const LOOK_STYLE: Record<LookStatus, { glyph: string; label: string; color: string; pattern: 'solid' | 'long-dash' | 'short-dash' | 'thin' }> = {
  measured: { glyph: '■', label: 'Measured', color: '#86FF9A', pattern: 'solid' },
  inferred: { glyph: '=', label: 'Calculated', color: '#86FF9A', pattern: 'long-dash' },
  forced: { glyph: '≥0', label: 'Forced to 0', color: '#86FF9A', pattern: 'long-dash' },
  unresolved: { glyph: '?', label: 'Unresolved', color: '#FFC857', pattern: 'short-dash' },
  conflict: { glyph: '!', label: 'Conflict', color: '#FF7A64', pattern: 'solid' },
  infeasible: { glyph: '!', label: 'Infeasible', color: '#FF7A64', pattern: 'long-dash' },
  unsolved: { glyph: '·', label: 'Not solved', color: '#8C877F', pattern: 'thin' },
};

export function roadLook(derived: StudioDerived, mode: StudioMode, roadId: RoadId): RoadLook {
  const road = derived.roadById[roadId];
  const lost = derived.lostRoadIds.has(roadId);
  if (!road) return { status: 'unsolved', value: null, lost };
  // Model mode shows the inputs only: what is measured, before any solving.
  if (mode === 'model') {
    return road.status === 'measured' && road.presentation !== 'conflict'
      ? { status: 'measured', value: road.value, lost } : { status: 'unsolved', value: null, lost };
  }
  if (road.presentation === 'conflict') {
    return road.status === 'measured'
      ? { status: 'conflict', value: road.value, lost }
      : { status: 'infeasible', value: road.value, lost };
  }
  if (road.status === 'measured') return { status: 'measured', value: road.value, lost };
  if (road.status === 'inferred') return { status: 'inferred', value: road.value, lost };
  if (road.forcedValue !== null) return { status: 'forced', value: null, lost };
  return { status: 'unresolved', value: null, lost };
}
