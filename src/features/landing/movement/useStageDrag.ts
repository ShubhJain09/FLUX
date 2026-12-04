import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { DRAG, draggedOffset, rotatedOffset, type ViewOffset } from './stagePresentation';

const ZERO: ViewOffset = { rx: 0, rz: 0 };

/**
 * Drag-to-rotate for the CSS-3D stage (MOTION_SPEC §4.3): a 5 px threshold, rAF-throttled updates,
 * mouse rotates both axes, touch only around Z (the viewport keeps touch-action: pan-y for page scroll).
 * A click that ends a drag is not a road pick: callers check `endedDrag()` in their click handler.
 */
export function useStageDrag() {
  const [offset, setOffset] = useState<ViewOffset>(ZERO);
  const [dragging, setDragging] = useState(false);
  const moved = useRef(false);
  const detach = useRef<(() => void) | null>(null);

  useEffect(() => () => detach.current?.(), []);

  const onPointerDown = useCallback((event: ReactPointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    detach.current?.();
    const startX = event.clientX;
    const startY = event.clientY;
    const start = offset;
    const touch = event.pointerType === 'touch';
    let frame = 0;
    let latest = { dx: 0, dy: 0 };
    moved.current = false;

    const move = (moveEvent: PointerEvent) => {
      latest = { dx: moveEvent.clientX - startX, dy: moveEvent.clientY - startY };
      if (!moved.current && Math.abs(latest.dx) + Math.abs(latest.dy) < DRAG.threshold) return;
      moved.current = true;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        setDragging(true);
        setOffset(draggedOffset(start, latest.dx, latest.dy, touch));
      });
    };
    const end = () => {
      detach.current?.();
      setDragging(false);
      // The click event fires after pointerup; keep `moved` until then so it is not read as a pick.
      setTimeout(() => { moved.current = false; }, 0);
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', end);
    addEventListener('pointercancel', end);
    detach.current = () => {
      cancelAnimationFrame(frame);
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', end);
      removeEventListener('pointercancel', end);
      detach.current = null;
    };
  }, [offset]);

  const endedDrag = useCallback(() => moved.current, []);
  const rotate = useCallback((direction: -1 | 1) => setOffset(current => rotatedOffset(current, direction)), []);
  const reset = useCallback(() => setOffset(ZERO), []);

  return { offset, dragging, onPointerDown, endedDrag, rotate, reset };
}
