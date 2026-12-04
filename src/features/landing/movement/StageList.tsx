import story from '../scroll-story/ScrollStory.module.css';
import { MOVEMENT_STAGES } from './stagePresentation';
import styles from './StageList.module.css';

/**
 * The four scroll stages. Plain buttons with aria-current="step" (AUDIT D-A2): each one scrolls its
 * block to the focus line, so clicking and scrolling always select the same stage.
 */
export function StageList({ activeIndex, blockRefs, onSelect }: {
  activeIndex: number;
  blockRefs: readonly ((element: HTMLElement | null) => void)[];
  onSelect: (index: number) => void;
}) {
  return (
    <ol className={`${story.list} ${styles.list}`} aria-label="How FLUX works">
      {MOVEMENT_STAGES.map((stage, index) => (
        <li key={stage.id} ref={blockRefs[index]} className={story.block}>
          <button type="button" className={styles.stage} aria-current={index === activeIndex ? 'step' : undefined}
            onClick={() => onSelect(index)}>
            <span className={styles.indicator} aria-hidden="true" />
            <span className={styles.heading}>
              <span className={styles.number}>{`0${index + 1}`}</span>
              <span className={styles.title}>{stage.title}</span>
            </span>
            <span className={styles.body}>{stage.body}</span>
          </button>
        </li>
      ))}
    </ol>
  );
}
