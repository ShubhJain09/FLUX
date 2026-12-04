import { useEffect, useState } from 'react';

const FRAMES = '⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏';
const FRAME_MS = 80;
const SPIN_MS = 560;

/**
 * Brief braille feedback after a recompute (MOTION_SPEC §5). Results never wait for it. Remount it with a new
 * `key` per recompute; its own 80 ms state stays local so the rest of the experiment does not re-render (AUDIT D-P2).
 */
export function SolveSpinner({ active }: { active: boolean }) {
  const [frame, setFrame] = useState(0);
  const [spinning, setSpinning] = useState(active);
  useEffect(() => {
    if (!active) return;
    const tick = window.setInterval(() => setFrame(current => (current + 1) % FRAMES.length), FRAME_MS);
    const stop = window.setTimeout(() => { window.clearInterval(tick); setSpinning(false); }, SPIN_MS);
    return () => { window.clearInterval(tick); window.clearTimeout(stop); };
  }, [active]);
  return <>{spinning ? FRAMES[frame] : ''}</>;
}
