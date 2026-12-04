import type { RoadId } from '../../../core/index';
import type { StudioDocument } from '../model/document';
import { deriveRoad } from '../model/derivation';
import type { Selection, StudioDerived } from './studioView';

/**
 * Roads to emphasise for the current selection, shared by the map and schematic so both views
 * highlight identically. `related` holds mathematical dependencies: the readings an inferred road
 * is computed from, the partners in an invariant relation, or the roads meeting at a junction.
 */
export function selectionFocus(document: StudioDocument, derived: StudioDerived, selection: Selection) {
  const related = new Set<RoadId>();
  if (!selection) return { selected: null, related };
  if (selection.kind === 'junction') {
    for (const road of document.network.roads) {
      if (road.sourceId === selection.id || road.targetId === selection.id) related.add(road.id);
    }
    return { selected: null, related };
  }
  const derivation = deriveRoad(document.network, derived.result, selection.id);
  derivation?.terms.forEach(term => related.add(term.roadId));
  for (const relation of derived.result.invariantSums) {
    if (relation.roadIds.includes(selection.id)) relation.roadIds.forEach(id => related.add(id));
  }
  related.delete(selection.id);
  return { selected: selection.id, related };
}
