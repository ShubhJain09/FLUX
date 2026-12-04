import type { RoadPresentation } from '../../../view-models/network';

/** Plain-language road status shared by the builder list and the schematic's accessible names. */
export const PRESENTATION_TEXT: Record<RoadPresentation, string> = {
  measured: 'Measured',
  synthetic: 'Measured · synthetic',
  inferred: 'Inferred',
  unresolved: 'Unresolved',
  conflict: 'Conflict',
};

/** Colour family: determined (green), unresolved (amber) or conflict (coral). */
export function presentationTone(presentation: RoadPresentation | undefined) {
  if (!presentation) return 'none';
  if (presentation === 'unresolved') return 'unresolved';
  if (presentation === 'conflict') return 'conflict';
  return 'determined';
}
