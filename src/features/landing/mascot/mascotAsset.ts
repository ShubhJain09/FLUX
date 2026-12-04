// Integration contract for the future rigged mascot (full spec: docs/handoff/MASCOT_ASSET_SPEC.md).
// Nothing here is the final character: until an approved GLB exists, MASCOT_ASSET stays null and the
// hero shows the approved temporary cat still.

export interface MascotClipNames {
  idle: string; tailSway: string; earFlickLeft: string; earFlickRight: string; blink: string;
  stand: string; jump: string;
}
export interface MascotRigNames { head: string; neck: string; morphBlink: string }

export interface MascotAssetConfig {
  /** Same-origin URL of the Draco/meshopt-compressed GLB. */
  url: string;
  /** Authored sitting height in metres (spec: 0.30–0.35). Used to frame the camera. */
  sittingHeight: number;
  clips: MascotClipNames;
  rig: MascotRigNames;
}

export const DEFAULT_CLIPS: MascotClipNames = {
  idle: 'idle', tailSway: 'tailSway', earFlickLeft: 'earFlick_L', earFlickRight: 'earFlick_R', blink: 'blink',
  stand: 'stand', jump: 'jump',
};
export const DEFAULT_RIG: MascotRigNames = { head: 'head', neck: 'neck', morphBlink: 'blink' };

/** Set this when the approved model is delivered. */
export const MASCOT_ASSET: MascotAssetConfig | null = null;

export type MascotMode = 'model' | 'reference' | 'still';
export type MascotOverride = { kind: 'reference' } | { kind: 'still' } | { kind: 'model'; url: string } | null;

/**
 * Verification hooks, deliberately explicit in the URL so they are never seen by accident:
 *   ?mascot=reference          procedural reference rig, development builds only
 *   ?mascot=still              force the still fallback
 *   ?mascotModel=/path/cat.glb preview a candidate model without a rebuild (same-origin paths only)
 */
export function readMascotOverride(search: string, development = false): MascotOverride {
  const params = new URLSearchParams(search);
  const model = params.get('mascotModel');
  if (model && /^\/(?!\/)[\w./-]+\.glb$/.test(model)) return { kind: 'model', url: model };
  const mode = params.get('mascot');
  // The primitive reference rig is a development tool only; production builds never show it.
  if (mode === 'reference' && development) return { kind: 'reference' };
  if (mode === 'still') return { kind: 'still' };
  return null;
}

export interface MascotEnvironment {
  asset: MascotAssetConfig | null;
  override: MascotOverride;
  webgl: boolean;
  reducedMotion: boolean;
  /** Viewport narrower than 700 px. */
  narrow: boolean;
  saveData: boolean;
  /** navigator.deviceMemory in GB when the browser reports it. */
  deviceMemory: number | null;
}

/** MEDIA_INTEGRATION §4.5: every condition that cannot afford or should not see animation gets the still. */
export function resolveMascotMode(env: MascotEnvironment): MascotMode {
  if (env.override?.kind === 'still') return 'still';
  if (env.reducedMotion || env.narrow || env.saveData || !env.webgl) return 'still';
  if (env.deviceMemory !== null && env.deviceMemory <= 2) return 'still';
  if (env.override?.kind === 'model' || env.asset) return 'model';
  if (env.override?.kind === 'reference') return 'reference';
  return 'still';
}

export function assetFor(env: Pick<MascotEnvironment, 'asset' | 'override'>): MascotAssetConfig | null {
  if (env.override?.kind === 'model') return { url: env.override.url, sittingHeight: 0.32, clips: DEFAULT_CLIPS, rig: DEFAULT_RIG };
  return env.asset;
}
