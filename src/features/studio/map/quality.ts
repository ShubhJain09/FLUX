/**
 * Adaptive rendering quality for the street map. The schematic (non-WebGL) view is the fallback
 * below 'low' and is chosen elsewhere; this module only trades visual polish for frame time.
 */
export type QualityTier = 'high' | 'balanced' | 'low';

export interface QualitySettings {
  /** Thin lighter extrusion on every roof, giving crisp roof rims. */
  roofCaps: boolean;
  /** Ground-level footprint hairlines under the massing. */
  footprintOutlines: boolean;
  /** Multiplier on the illustrative dot count (0 = no dots). Count stays derived from engine values. */
  particleScale: number;
  /** Bright head marks at the front of each illustrative trail. */
  particleHeads: boolean;
  /** Sensor pulse rings. */
  pulse: boolean;
  /** MSAA on the shared WebGL canvas; fixed when the map is created. */
  antialias: boolean;
}

export const QUALITY: Record<QualityTier, QualitySettings> = {
  high: { roofCaps: true, footprintOutlines: true, particleScale: 1, particleHeads: true, pulse: true, antialias: true },
  balanced: { roofCaps: true, footprintOutlines: false, particleScale: 0.6, particleHeads: true, pulse: true, antialias: true },
  low: { roofCaps: false, footprintOutlines: false, particleScale: 0, particleHeads: false, pulse: false, antialias: false },
};

const TIERS: readonly QualityTier[] = ['high', 'balanced', 'low'];
const isTier = (value: string | null): value is QualityTier => value !== null && (TIERS as readonly string[]).includes(value);

/** Frames slower than this at the 90th percentile (≈ 36 fps) step the tier down once. */
export const SLOW_FRAME_P90_MS = 28;
/** How long frame times are sampled after the map first becomes idle. */
export const FRAME_SAMPLE_MS = 3000;

export function lowerTier(tier: QualityTier): QualityTier {
  return tier === 'high' ? 'balanced' : 'low';
}

/** `?quality=high|balanced|low` (or a saved preference) pins the tier and disables the automatic step-down. */
export const QUALITY_PREFERENCE_KEY = 'flux.studio.quality';

/**
 * `?quality=` wins; otherwise a signed-in user's saved profile preference (mirrored to
 * localStorage by the account layer) pins the tier. 'auto' or nothing keeps adaptive selection.
 */
export function qualityOverride(search: string = window.location.search): QualityTier | null {
  let stored: string | null;
  try { stored = localStorage.getItem(QUALITY_PREFERENCE_KEY); } catch { stored = null; }
  const value = new URLSearchParams(search).get('quality') ?? stored;
  return isTier(value) ? value : null;
}

/**
 * Initial tier from coarse hardware hints. Hints are only a starting point; the frame-time probe
 * corrects them. Reduced motion caps at 'balanced' since most of the extra cost is animation.
 */
export function initialQualityTier(): QualityTier {
  const override = qualityOverride();
  if (override) return override;
  const cores = navigator.hardwareConcurrency || 4;
  // deviceMemory is Chromium-only and absent from the DOM typings.
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  const pixels = window.innerWidth * window.innerHeight * window.devicePixelRatio ** 2;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let tier: QualityTier = cores >= 8 && memory >= 8 && pixels <= 3840 * 2400 ? 'high' : 'balanced';
  if (cores <= 2 || memory <= 2) tier = 'low';
  if (reducedMotion && tier === 'high') tier = 'balanced';
  return tier;
}

/** Resolves with the 90th-percentile frame time over `durationMs`, or null if cancelled. */
export function measureFrameP90(durationMs: number, signal: { cancelled: boolean }): Promise<number | null> {
  return new Promise(resolve => {
    const deltas: number[] = [];
    let start = 0;
    let last = 0;
    const tick = (now: number) => {
      if (signal.cancelled) return resolve(null);
      if (start === 0) start = now;
      else deltas.push(now - last);
      last = now;
      if (now - start < durationMs) {
        requestAnimationFrame(tick);
        return;
      }
      deltas.sort((a, b) => a - b);
      resolve(deltas.length ? deltas[Math.floor(deltas.length * 0.9)] ?? null : null);
    };
    requestAnimationFrame(tick);
  });
}
