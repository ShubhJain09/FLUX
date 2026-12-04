import { useRef } from 'react';
import { SectionHeader } from '../layout/SectionHeader';
import story from '../scroll-story/ScrollStory.module.css';
import { useScrollStage } from '../scroll-story/useScrollStage';
import { ModelStage3D } from './ModelStage3D';
import { StageList } from './StageList';
import { MOVEMENT_STAGES } from './stagePresentation';
import { useBuildIn } from './useBuildIn';
import styles from './HowItWorks.module.css';

/** "02 · Technology — Movement, understood.": the scroll-driven story beside the pinned spatial stage. */
export function HowItWorks() {
  const sectionRef = useRef<HTMLElement>(null);
  const stickyRef = useRef<HTMLDivElement>(null);
  const { activeIndex, blockRefs, scrollToStage } = useScrollStage(MOVEMENT_STAGES.length, stickyRef);
  const built = useBuildIn(sectionRef);

  return (
    <section ref={sectionRef} id="technology" data-component="HowItWorks" className={styles.section} aria-labelledby="technology-title">
      <div className="flux-container">
        <SectionHeader number="02" kicker="Technology" title="Movement, understood." titleId="technology-title"
          titleBasis="520px" ledeBasis="440px"
          lede="FLUX turns a road network into a system of equations, solves exactly what the measurements allow, and shows its working for every number it reports." />
        <div data-component="ScrollStory" className={`${story.grid} ${styles.story}`}>
          <StageList activeIndex={activeIndex} blockRefs={blockRefs} onSelect={scrollToStage} />
          <div ref={stickyRef} className={story.sticky}>
            <ModelStage3D stageIndex={activeIndex} built={built} />
          </div>
        </div>
      </div>
    </section>
  );
}
