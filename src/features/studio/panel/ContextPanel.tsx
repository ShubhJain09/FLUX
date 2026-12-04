import { BuilderPanel } from '../builder/BuilderPanel';
import { useStudio } from '../state/StudioStore';
import { JunctionInspector } from './JunctionInspector';
import { ModeBrief } from './ModeBrief';
import { RoadInspector } from './RoadInspector';

/**
 * Right-hand contextual panel: the selected road or junction, otherwise the brief for the current
 * mode. In Model mode the network editor stays below whatever is shown, so adding a junction
 * (which selects it) never hides the editor.
 */
export function ContextPanel() {
  const { state } = useStudio();
  const { selection, mode } = state;
  return (
    <>
      {selection?.kind === 'road' ? <RoadInspector key={selection.id} roadId={selection.id} />
        : selection?.kind === 'junction' ? <JunctionInspector key={selection.id} junctionId={selection.id} />
          : <ModeBrief />}
      {mode === 'model' && (
        <aside aria-label="Network builder">
          <BuilderPanel embedded />
        </aside>
      )}
    </>
  );
}
