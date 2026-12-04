// Pure behaviour model for the hero mascot. It knows nothing about Three.js or React: every frame it turns
// time, scroll and scene changes into normalised pose signals that any rig (reference or final GLB) applies.
//
// Conventions (match the asset spec in docs/handoff/MASCOT_ASSET_SPEC.md):
// - headYaw > 0 turns the head toward the character's left (+X when the model faces +Z).
// - headPitch > 0 lifts the gaze.
// - *Progress values run 0 → 1 across a one-shot gesture and are null when the gesture is idle,
//   so a GLB clip can be scrubbed directly and a procedural rig can shape its own curve.

export interface GazeTarget { x: number; y: number }

export interface MascotInput {
  /** Seconds since the behaviour started. */
  time: number;
  /** Seconds since the previous update (clamped by the caller). */
  delta: number;
  /** Hero scroll progress: 0 with the hero fully in view, 1 once it has scrolled out. */
  scroll: number;
  sceneIndex: number;
  /** Where the active scene's subject sits, in normalised frame coordinates (0..1). */
  focus: GazeTarget;
}

export interface MascotFrame {
  headYaw: number;
  headPitch: number;
  blinkProgress: number | null;
  earLeftProgress: number | null;
  earRightProgress: number | null;
  /** Both ears lift briefly when the scene changes. 0..1. */
  earPerk: number;
  /** Continuous tail phase in radians and its amplitude (reduced while standing or jumping). */
  tailPhase: number;
  tailAmplitude: number;
  /** -1..1 breathing cycle for the idle loop. */
  breath: number;
  /** 0 seated → 1 standing, driven by scroll. */
  stand: number;
  /** 0..1 scrubbed jump into the next section; null before the jump begins. */
  jumpProgress: number | null;
}

export const MASCOT_TIMING = {
  blinkInterval: [2.5, 6] as const,
  blinkDuration: 0.16,
  doubleBlinkChance: 0.2,
  earInterval: [6, 12] as const,
  earDuration: 0.35,
  wanderInterval: [4, 9] as const,
  glanceDuration: 1.2,
  perkDuration: 0.6,
  tailPeriod: 2.6,
  breathPeriod: 4.5,
  standRange: [0.12, 0.4] as const,
  jumpRange: [0.55, 0.95] as const,
  maxYaw: 0.75,
  maxPitch: 0.35,
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const smoothstep = (edge0: number, edge1: number, value: number) => {
  const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};
/** Frame-rate independent exponential smoothing. */
const damp = (current: number, target: number, lambda: number, delta: number) => current + (target - current) * (1 - Math.exp(-lambda * delta));

/** Map the scene subject to a head orientation: subjects on screen-left turn the head to the character's left. */
export function gazeFor(focus: GazeTarget): { yaw: number; pitch: number } {
  return { yaw: clamp((0.5 - focus.x) * 1.1, -MASCOT_TIMING.maxYaw, MASCOT_TIMING.maxYaw),
    pitch: clamp((0.5 - focus.y) * 0.5, -MASCOT_TIMING.maxPitch, MASCOT_TIMING.maxPitch) };
}

export class MascotBehavior {
  private readonly random: () => number;
  private nextBlink: number;
  private blinkStart = -Infinity;
  private pendingDoubleBlink = false;
  private nextEar: number;
  private earStart = -Infinity;
  private earSide: 'left' | 'right' = 'left';
  private nextWander: number;
  private wander = { yaw: 0, pitch: 0 };
  private lastScene: number | null = null;
  private glanceStart = -Infinity;
  private yaw = 0;
  private pitch = 0;
  private tailPhase = 0;

  constructor(random: () => number = Math.random) {
    this.random = random;
    this.nextBlink = this.between(MASCOT_TIMING.blinkInterval);
    this.nextEar = this.between(MASCOT_TIMING.earInterval);
    this.nextWander = this.between(MASCOT_TIMING.wanderInterval);
  }

  private between([min, max]: readonly [number, number]) { return min + (max - min) * this.random(); }

  private gesture(start: number, duration: number, time: number): number | null {
    const t = (time - start) / duration;
    return t >= 0 && t < 1 ? t : null;
  }

  update({ time, delta, scroll, sceneIndex, focus }: MascotInput): MascotFrame {
    const { blinkDuration, earDuration, glanceDuration, perkDuration } = MASCOT_TIMING;

    // Scene change: a quick glance toward the new subject plus an ear perk. The first scene is not a "change".
    if (this.lastScene !== null && sceneIndex !== this.lastScene) this.glanceStart = time;
    this.lastScene = sceneIndex;

    if (time >= this.nextBlink) {
      this.blinkStart = time;
      if (this.pendingDoubleBlink) { this.pendingDoubleBlink = false; this.nextBlink = time + this.between(MASCOT_TIMING.blinkInterval); }
      else if (this.random() < MASCOT_TIMING.doubleBlinkChance) { this.pendingDoubleBlink = true; this.nextBlink = time + blinkDuration * 1.8; }
      else this.nextBlink = time + this.between(MASCOT_TIMING.blinkInterval);
    }
    if (time >= this.nextEar) {
      this.earStart = time;
      this.earSide = this.random() < 0.5 ? 'left' : 'right';
      this.nextEar = time + this.between(MASCOT_TIMING.earInterval);
    }
    if (time >= this.nextWander) {
      this.wander = { yaw: (this.random() - 0.5) * 0.24, pitch: (this.random() - 0.5) * 0.12 };
      this.nextWander = time + this.between(MASCOT_TIMING.wanderInterval);
    }

    const stand = smoothstep(MASCOT_TIMING.standRange[0], MASCOT_TIMING.standRange[1], scroll);
    const jumpRaw = (scroll - MASCOT_TIMING.jumpRange[0]) / (MASCOT_TIMING.jumpRange[1] - MASCOT_TIMING.jumpRange[0]);
    const jumpProgress = jumpRaw > 0 ? clamp(jumpRaw, 0, 1) : null;

    // Gaze: watch the footage, wander slightly, overshoot briefly on a scene change, look ahead once standing.
    const base = gazeFor(focus);
    const glance = this.gesture(this.glanceStart, glanceDuration, time);
    const overshoot = glance === null ? 0 : Math.sin(glance * Math.PI) * 0.18 * Math.sign(base.yaw || 1);
    const targetYaw = (base.yaw + this.wander.yaw + overshoot) * (1 - stand);
    const targetPitch = (base.pitch + this.wander.pitch) * (1 - stand) - stand * 0.15;
    const speed = glance === null ? 3 : 7;
    this.yaw = damp(this.yaw, targetYaw, speed, delta);
    this.pitch = damp(this.pitch, targetPitch, speed, delta);

    this.tailPhase = (this.tailPhase + delta * (2 * Math.PI / MASCOT_TIMING.tailPeriod)) % (2 * Math.PI);
    const perk = this.gesture(this.glanceStart, perkDuration, time);
    const ear = this.gesture(this.earStart, earDuration, time);

    return {
      headYaw: this.yaw,
      headPitch: this.pitch,
      blinkProgress: this.gesture(this.blinkStart, blinkDuration, time),
      earLeftProgress: this.earSide === 'left' ? ear : null,
      earRightProgress: this.earSide === 'right' ? ear : null,
      earPerk: perk === null ? 0 : Math.sin(perk * Math.PI),
      tailPhase: this.tailPhase,
      tailAmplitude: 1 - 0.6 * stand,
      breath: Math.sin(time * 2 * Math.PI / MASCOT_TIMING.breathPeriod),
      stand,
      jumpProgress,
    };
  }
}
