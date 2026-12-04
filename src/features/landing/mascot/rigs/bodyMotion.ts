import type { Object3D } from 'three';
import type { MascotFrame } from '../mascotBehavior';

/** Latest behaviour output, written once per frame by the driver and read by whichever rig is mounted. */
export interface MascotFrameSource { readonly current: MascotFrame | null }

export class MascotFrameSlot implements MascotFrameSource {
  current: MascotFrame | null = null;
  set(frame: MascotFrame) { this.current = frame; }
}

/**
 * Whole-body motion shared by every rig: a slight rise when standing and the scroll-scrubbed jump.
 * The jump arcs up, then drops forward and out of frame toward the next section. Root motion in the
 * GLB must therefore stay off (asset spec): the path is owned here, by scroll.
 */
export function applyBodyMotion(root: Object3D, frame: MascotFrame) {
  const p = frame.jumpProgress ?? 0;
  root.position.set(0, frame.stand * 0.012 + 0.3 * Math.sin(Math.PI * p) - 0.7 * p * p, -0.35 * p);
  root.rotation.set(0.5 * p, 0, 0);
}
