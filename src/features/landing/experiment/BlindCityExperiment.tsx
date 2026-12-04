import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
import { usePrefersReducedMotion } from '../hero/media/useMediaEnvironment';
import { landingActions } from '../landingStore';
import { SectionHeader } from '../layout/SectionHeader';
import { buildExperimentView } from '../model/experiment';
import { baselineExperiment, corridorForRoad, southRoad } from '../model/scenarios';
import { CorridorDiagram } from './CorridorDiagram';
import { experimentReducer, initialExperimentState, readingFormOpen, type ExperimentAction } from './experimentReducer';
import { experimentPhase, sectionLede, showSuggestion, suggestionText } from './experimentPresentation';
import { MathEvidence } from './MathEvidence';
import { StepTracker } from './StepTracker';
import { SuggestionPanel } from './SuggestionPanel';
import { useGuidedReplay } from './useGuidedReplay';
import { VisibilityPanel } from './VisibilityPanel';
import styles from './BlindCityExperiment.module.css';

/** Delay before the new sensor's input takes focus, letting the form render first (prototype placeSensor). */
const FOCUS_DELAY_MS = 80;

// Static facts for the section copy, computed once by the engine: the baseline (for the lede) and the
// junction-only rank (every sensor off, so no reading adds rank) for the "Why" paragraph.
const BASELINE_VIEW = buildExperimentView(baselineExperiment);
const JUNCTION_RANK = buildExperimentView({ ...baselineExperiment, northEnabled: false, centralEnabled: false }).evidence.rank;

export function BlindCityExperiment() {
  const reducedMotion = usePrefersReducedMotion();
  const [state, dispatch] = useReducer(experimentReducer, initialExperimentState);
  const { northEnabled, centralEnabled, southPlaced, southReading } = state;
  const view = useMemo(
    () => buildExperimentView({ northEnabled, centralEnabled, southPlaced, southReading }),
    [northEnabled, centralEnabled, southPlaced, southReading],
  );
  const replay = useGuidedReplay(dispatch, reducedMotion);
  const inputRef = useRef<HTMLInputElement>(null);
  const focusTimer = useRef<number | undefined>(undefined);

  const phase = experimentPhase(view);
  useEffect(() => { landingActions.setExperimentPhase(phase); }, [phase]);
  useEffect(() => () => window.clearTimeout(focusTimer.current), []);

  /** Every manual action cancels the guided replay first (MOTION_SPEC §5). */
  const { cancel } = replay;
  const act = useCallback((action: ExperimentAction) => { cancel(); dispatch(action); }, [cancel]);

  const focusInput = useCallback(() => {
    window.clearTimeout(focusTimer.current);
    focusTimer.current = window.setTimeout(() => { inputRef.current?.focus(); inputRef.current?.select(); }, FOCUS_DELAY_MS);
  }, []);
  const placeSensor = useCallback(() => { act({ type: 'place-sensor' }); focusInput(); }, [act, focusInput]);
  const editReading = useCallback(() => { act({ type: 'edit-reading' }); focusInput(); }, [act, focusInput]);

  const southCorridor = corridorForRoad(southRoad) ?? southRoad;

  return (
    <section id="discover" data-component="BlindCityExperiment" className={styles.section} aria-labelledby="discover-title">
      <div className="flux-container">
        <SectionHeader number="03" kicker="Discover · The Blind City Experiment" titleId="discover-title"
          title="What happens when a city goes blind?" lede={sectionLede(BASELINE_VIEW)}
          titleBasis="600px" titleMax="980px" ledeBasis="420px" />

        <div className={styles.frame}>
          <div className={styles.rail}>
            <span>Blind City · three-corridor network</span>
            <span className={styles.synthetic}><span className={styles.syntheticMark} aria-hidden="true" />Synthetic demonstration · not live data</span>
          </div>

          <StepTracker phase={phase} />

          <div className={styles.body}>
            <CorridorDiagram view={view} reducedMotion={reducedMotion}
              onToggleSensor={sensor => act({ type: 'toggle-sensor', sensor })} onPlaceSensor={placeSensor} onEditReading={editReading}
              form={{
                open: readingFormOpen(state), draft: state.draft, error: state.draftError, inputRef,
                onDraft: draft => act({ type: 'set-draft', draft }),
                onSubmit: () => act({ type: 'submit-reading', limit: view.readingLimit }),
                onClose: () => act({ type: 'close-editing' }),
                onRemove: () => act({ type: 'remove-sensor' }),
              }} />
            <VisibilityPanel view={view} revision={state.revision} reducedMotion={reducedMotion}
              playing={replay.playing} onReplay={() => replay.start()} onReset={() => act({ type: 'reset' })}
              suggestion={!southPlaced && showSuggestion(view) && (
                <SuggestionPanel text={suggestionText(view)} corridor={southCorridor} onPlace={placeSensor} />
              )} />
          </div>

          <MathEvidence view={view} junctionRank={JUNCTION_RANK} />
        </div>
      </div>
    </section>
  );
}
