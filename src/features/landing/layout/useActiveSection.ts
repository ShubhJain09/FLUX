import { useEffect, useState } from 'react';

/**
 * Current section: the last of `ids` whose top has passed the middle of the viewport (MOTION_SPEC §3).
 * One passive scroll listener coalesced into a rAF; React state changes only when the section changes.
 */
export function useActiveSection(ids: readonly string[], fallback = 'top'): string {
  const [section, setSection] = useState(fallback);
  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      let current = fallback;
      for (const id of ids) {
        const element = document.getElementById(id);
        if (element && element.getBoundingClientRect().top < innerHeight * 0.5) current = id;
      }
      setSection(current);
    };
    const queue = () => { if (!frame) frame = requestAnimationFrame(measure); };
    queue();
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', queue);
    return () => { cancelAnimationFrame(frame); removeEventListener('scroll', queue); removeEventListener('resize', queue); };
  }, [ids, fallback]);
  return section;
}
