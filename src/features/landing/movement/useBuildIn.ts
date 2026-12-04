import { useEffect, useState, type RefObject } from 'react';

/**
 * Build-in trigger (MOTION_SPEC §4.1): becomes true once the section top is above 70 % of the viewport
 * while the section is still on screen. It resets only after the section is scrolled back below the
 * viewport, so scrolling past and returning from below does not replay the build.
 */
export function useBuildIn(sectionRef: RefObject<HTMLElement | null>): boolean {
  const [built, setBuilt] = useState(false);

  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const section = sectionRef.current;
      if (!section) return;
      const { top, bottom } = section.getBoundingClientRect();
      const viewport = innerHeight;
      const reached = top < viewport * 0.7 && bottom > 0;
      setBuilt(current => reached || (current && top <= viewport));
    };
    const queue = () => { if (!frame) frame = requestAnimationFrame(measure); };
    queue();
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', queue);
    return () => { cancelAnimationFrame(frame); removeEventListener('scroll', queue); removeEventListener('resize', queue); };
  }, [sectionRef]);

  return built;
}
