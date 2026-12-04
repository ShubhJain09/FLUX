import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { usePrefersReducedMotion } from '../hero/media/useMediaEnvironment';

/**
 * Scroll-stage controller from the approved prototype (MOTION_SPEC §3):
 * - focus line: viewport centre on wide screens; on narrow screens, the middle of the space under the pinned visual;
 * - active stage: the block whose centre is nearest the focus line (React state changes only on index change);
 * - stage opacity: 0.3 + 0.7 × max(0, 1 − distance / (0.85 × blockHeight)), written straight to the DOM.
 */
export function useScrollStage(count: number, stickyRef: RefObject<HTMLElement | null>) {
  const blocks = useRef<(HTMLElement | null)[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const reducedMotion = usePrefersReducedMotion();

  const focusLine = useCallback(() => {
    const viewport = innerHeight;
    if (matchMedia('(width >= 900px)').matches || !stickyRef.current) return viewport * 0.5;
    return (stickyRef.current.getBoundingClientRect().bottom + viewport) / 2;
  }, [stickyRef]);

  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const focus = focusLine();
      let best = 0;
      let bestDistance = Infinity;
      blocks.current.forEach((block, index) => {
        if (!block) return;
        const rect = block.getBoundingClientRect();
        const distance = Math.abs(rect.top + rect.height / 2 - focus);
        if (distance < bestDistance) { bestDistance = distance; best = index; }
        block.style.opacity = (0.3 + 0.7 * Math.max(0, 1 - distance / (rect.height * 0.85))).toFixed(3);
      });
      setActiveIndex(best);
    };
    const queue = () => { if (!frame) frame = requestAnimationFrame(measure); };
    queue();
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', queue);
    return () => { cancelAnimationFrame(frame); removeEventListener('scroll', queue); removeEventListener('resize', queue); };
  }, [focusLine, count]);

  const blockRefs = useMemo(() => Array.from({ length: count }, (_, index) => (element: HTMLElement | null) => {
    blocks.current[index] = element;
  }), [count]);

  /** Clicking a stage scrolls it to the focus line, so manual and scroll selection always agree. */
  const scrollToStage = useCallback((index: number) => {
    const block = blocks.current[index];
    if (!block) return;
    const rect = block.getBoundingClientRect();
    scrollTo({ top: scrollY + rect.top + rect.height / 2 - focusLine(), behavior: reducedMotion ? 'auto' : 'smooth' });
  }, [focusLine, reducedMotion]);

  return { activeIndex, blockRefs, scrollToStage };
}
