import { useId, useState } from 'react';
import {
  corridorName, evidenceLines, mathStatus, orderedRoads, roadStatusWord, roadTableTone, statusTone, whyText, type ExperimentView,
} from './experimentPresentation';
import styles from './MathEvidence.module.css';
import tones from './tones.module.css';

/** "How does this work?" disclosure (FLUX Landing.dc.html lines 418–470), collapsed by default. */
export function MathEvidence({ view, junctionRank }: { view: ExperimentView; junctionRank: number }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  return (
    <div className={styles.disclosure}>
      <button type="button" className={styles.toggle} aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(value => !value)}>
        <span className={styles.toggleText}>How does this work?<span className={styles.toggleHint}>View mathematical evidence</span></span>
        <span className={styles.icon} aria-hidden="true">{open ? '−' : '+'}</span>
      </button>
      <div id={panelId} className={styles.panel} hidden={!open}>
        {open && <EvidenceColumns view={view} junctionRank={junctionRank} />}
      </div>
    </div>
  );
}

function EvidenceColumns({ view, junctionRank }: { view: ExperimentView; junctionRank: number }) {
  const statusClass = tones[statusTone(view)];
  return (
    <>
      <div className={styles.equations}>
        <div className={styles.heading}>Equations · rank {view.evidence.systemRank} of {view.total}</div>
        {evidenceLines(view).map(line => (
          <div key={line.text} className={`${styles.line} ${tones[line.tone]}`}>
            <span className={styles.lineText} data-struck={line.struck}>{line.text}</span>
            <span className={styles.lineTag}>{line.tag}</span>
          </div>
        ))}
      </div>
      <div className={styles.values}>
        <table className={styles.table}>
          <caption className={styles.caption}>Road values · veh/h</caption>
          <tbody>
            {orderedRoads(view).map(road => {
              const tone = tones[roadTableTone(road)];
              return (
                <tr key={road.id}>
                  <th scope="row" className={styles.roadId}>{road.id}</th>
                  <td className={styles.corridor}>{corridorName(road.id)}</td>
                  <td className={`${styles.value} ${tone}`}>{road.label === '?' ? '—' : road.label}</td>
                  <td className={`${styles.statusWord} ${tone}`}>{roadStatusWord(road)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className={styles.why}>
        <div className={styles.heading}>Why</div>
        <p className={styles.whyText}>{whyText(view.total, junctionRank)}</p>
        <p className={`${styles.mathStatus} ${statusClass}`}>{mathStatus(view)}</p>
      </div>
    </>
  );
}
