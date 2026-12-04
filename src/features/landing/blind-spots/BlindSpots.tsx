import { useMemo, useRef } from 'react';
import fixtures from '../../../../fixtures/landing-page.json';
import { buildBlindSpotsView } from '../model/views';
import { SectionHeader } from '../layout/SectionHeader';
import { useScrollStage } from '../scroll-story/useScrollStage';
import story from '../scroll-story/ScrollStory.module.css';
import styles from './BlindSpots.module.css';

type Stage = 'measured' | 'connected' | 'unresolved';
type EdgeStatus = 'measured' | 'inferred' | 'unresolved';

const STAGES: readonly { key: Stage; title: string; body: string }[] = [
  { key: 'measured', title: 'Measured', body: 'Counters record flow on a small share of roads. Everything else is blank.' },
  { key: 'connected', title: 'Connected', body: 'Every vehicle entering a junction must leave it. Measured and unmeasured roads share the same equations.' },
  { key: 'unresolved', title: 'Unresolved', body: 'Some gaps can be filled exactly. Others cannot, and filling them anyway produces confident wrong numbers.' },
];

const LAYOUT = fixtures.networks['landing-blind-spots'].layout as Record<string, { x: number; y: number }>;

/** Per-stage edge styling (MOTION_SPEC §3.1). The measured/derivable/undetermined statuses come from the engine. */
function edgeStyle(stage: Stage, status: EdgeStatus) {
  if (status === 'measured') return { stroke: 'var(--green)', width: stage === 'measured' ? 4 : 3, dash: 'none', opacity: 1 };
  if (stage === 'measured') return { stroke: 'var(--ink-1)', width: 1.5, dash: '2 7', opacity: 0.16 };
  if (stage === 'connected') return { stroke: 'var(--ink-1)', width: 2, dash: 'none', opacity: 0.6 };
  return status === 'inferred'
    ? { stroke: 'var(--green)', width: 2, dash: 'none', opacity: 0.45 }
    : { stroke: 'var(--amber)', width: 2.5, dash: '5 6', opacity: 1 };
}

export function BlindSpots() {
  const view = useMemo(() => buildBlindSpotsView(), []);
  const sticky = useRef<HTMLDivElement>(null);
  const { activeIndex, blockRefs, scrollToStage } = useScrollStage(STAGES.length, sticky);
  const stage = STAGES[activeIndex]!;

  const edges = useMemo(() => {
    const status = (id: string): EdgeStatus => view.observability.measured.includes(id) ? 'measured'
      : view.observability.inferred.includes(id) ? 'inferred' : 'unresolved';
    return (view.result.equationSystem?.network.roads ?? []).map(road => ({
      id: road.id, from: LAYOUT[road.sourceId]!, to: LAYOUT[road.targetId]!, status: status(road.id),
    }));
  }, [view]);
  const captions: Record<Stage, string> = { measured: view.measuredCaption, connected: view.connectedCaption, unresolved: 'derivable vs undetermined' };
  const nodeRadius = stage.key === 'connected' ? 8 : 4;
  const nodeOpacity = stage.key === 'measured' ? 0.25 : stage.key === 'connected' ? 1 : 0.6;

  return (
    <section id="blind-spots" className={styles.section} data-component="BlindSpots" aria-labelledby="blind-spots-title">
      <div className="flux-container">
        <SectionHeader number="01" kicker="The problem" title="Every city has blind spots." titleId="blind-spots-title" titleBasis="480px" titleMax="720px" ledeBasis="460px"
          lede="A city sees its traffic through a handful of fixed counters. Between them, roads carry vehicles nobody records. Planners fill those gaps with assumptions, and rarely know which numbers were measured, which were derived and which were guessed." />
        <div className={`${story.grid} ${styles.story}`}>
          <ol className={story.list} aria-label="Network view">
            {STAGES.map((item, index) => (
              <li key={item.key} ref={blockRefs[index]} className={story.block}>
                <button type="button" className={styles.stage} aria-current={index === activeIndex ? 'step' : undefined} onClick={() => scrollToStage(index)}>
                  <span className={styles.stageNumber}>0{index + 1}</span>
                  <span className={styles.stageCopy}><span className={styles.stageTitle}>{item.title}</span><span className={styles.stageBody}>{item.body}</span></span>
                </button>
              </li>
            ))}
          </ol>
          <div ref={sticky} className={`${story.sticky} ${styles.sticky}`}>
            <figure className={styles.frame}>
              <figcaption className={styles.rail}><span>Illustrative network · {stage.title}</span><span>{captions[stage.key]}</span></figcaption>
              <svg viewBox="0 0 720 420" className={styles.diagram} role="img" aria-label={`Illustrative road network, view: ${stage.title}. ${captions[stage.key]}.`}>
                {edges.map(edge => {
                  const style = edgeStyle(stage.key, edge.status);
                  return <line key={edge.id} x1={edge.from.x} y1={edge.from.y} x2={edge.to.x} y2={edge.to.y} className={styles.edge}
                    style={{ stroke: style.stroke, strokeWidth: style.width, strokeDasharray: style.dash, opacity: style.opacity }} />;
                })}
                {Object.entries(LAYOUT).map(([id, point]) => (
                  <circle key={id} cx={point.x} cy={point.y} className={styles.node} style={{ r: nodeRadius, opacity: nodeOpacity }} />
                ))}
                {edges.filter(edge => edge.status === 'measured').map(edge => (
                  <rect key={edge.id} x={(edge.from.x + edge.to.x) / 2 - 6} y={(edge.from.y + edge.to.y) / 2 - 6} width={12} height={12}
                    className={styles.sensor} style={{ opacity: stage.key === 'unresolved' ? 0.7 : 1 }} />
                ))}
              </svg>
              <div className={styles.legend}>
                <span><span className={styles.keyMeasured} aria-hidden="true" />Measured</span>
                <span style={{ opacity: stage.key === 'measured' ? 0.3 : 1 }}><span className={styles.keyJunction} aria-hidden="true" />Junction · in = out</span>
                <span style={{ opacity: stage.key === 'unresolved' ? 1 : 0.3 }}><span className={styles.keyDerivable} aria-hidden="true" />Derivable</span>
                <span style={{ opacity: stage.key === 'unresolved' ? 1 : 0.3 }}><span className={styles.keyUnknown} aria-hidden="true" />Cannot be determined</span>
              </div>
            </figure>
            <div className={styles.progress} aria-hidden="true">
              {STAGES.map((item, index) => <span key={item.key} data-reached={index <= activeIndex || undefined} />)}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
