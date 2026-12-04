import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { AnimationMixer, Box3, LoopRepeat, Quaternion, Vector3, type AnimationAction, type AnimationClip, type Group, type Mesh, type Object3D } from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { MascotAssetConfig } from '../mascotAsset';
import { applyBodyMotion, type MascotFrameSource } from './bodyMotion';

// Adapter for the approved rigged GLB (docs/handoff/MASCOT_ASSET_SPEC.md). Clips animate disjoint bone
// sets so they can be layered without additive maths. Gestures are scrubbed from behaviour progress;
// the head is aimed procedurally on top of whatever the clips do.

/** Framing height used by the camera (metres). The GLB is scaled to match its declared sitting height. */
export const STAGE_SITTING_HEIGHT = 0.32;
const Y_AXIS = new Vector3(0, 1, 0);
const X_AXIS = new Vector3(1, 0, 0);

type Scrubbed = 'earFlickLeft' | 'earFlickRight' | 'stand' | 'jump' | 'blink';

/** Mutable per-instance animation state. Lives in a ref: it is changed every frame, never rendered. */
interface Runtime {
  mixer: AnimationMixer;
  head: Object3D | null;
  headRest: Quaternion | null;
  blinkTargets: { mesh: Mesh; index: number }[];
  loops: { idle: AnimationAction | null; tailSway: AnimationAction | null };
  scrubbed: Record<Scrubbed, AnimationAction | null>;
  yaw: Quaternion;
  pitch: Quaternion;
}

export function GltfMascot({ asset, frameSource }: { asset: MascotAssetConfig; frameSource: MascotFrameSource }) {
  // Meshopt is decoded by a bundled decoder; Draco is disabled because its decoder would load from a CDN.
  const gltf = useGLTF(asset.url, false, true);
  const root = useMemo(() => clone(gltf.scene), [gltf.scene]);
  const stage = useRef<Group>(null);
  const runtime = useRef<Runtime | null>(null);

  useEffect(() => {
    const next = createRuntime(root, gltf.animations, asset);
    if (import.meta.env.DEV) reportAssetIssues(root, next, asset);
    runtime.current = next;
    return () => { next.mixer.stopAllAction(); next.mixer.uncacheRoot(root); runtime.current = null; };
  }, [root, gltf.animations, asset]);

  useFrame((_, delta) => {
    const frame = frameSource.current;
    const rig = runtime.current;
    if (!frame || !rig) return;
    rig.loops.idle?.setEffectiveWeight(1 - frame.stand);
    rig.loops.tailSway?.setEffectiveWeight(frame.tailAmplitude);
    scrub(rig.scrubbed.earFlickLeft, frame.earLeftProgress);
    scrub(rig.scrubbed.earFlickRight, frame.earRightProgress);
    scrub(rig.scrubbed.stand, frame.stand > 0 ? frame.stand : null);
    scrub(rig.scrubbed.jump, frame.jumpProgress);
    scrub(rig.scrubbed.blink, frame.blinkProgress);
    // Reset the head to its rest pose first, so the aim never accumulates when no clip animates the head.
    if (rig.head && rig.headRest) rig.head.quaternion.copy(rig.headRest);
    rig.mixer.update(Math.min(delta, 0.1));
    const blink = frame.blinkProgress === null ? 0 : Math.sin(frame.blinkProgress * Math.PI);
    for (const target of rig.blinkTargets) setInfluence(target, blink);
    if (rig.head) {
      rig.yaw.setFromAxisAngle(Y_AXIS, frame.headYaw);
      rig.pitch.setFromAxisAngle(X_AXIS, -frame.headPitch);
      rig.head.quaternion.multiply(rig.yaw).multiply(rig.pitch);
    }
    // Body motion is expressed in stage metres, so it moves the unscaled outer group.
    if (stage.current) applyBodyMotion(stage.current, frame);
  });

  return <group ref={stage}><group scale={STAGE_SITTING_HEIGHT / asset.sittingHeight}><primitive object={root} /></group></group>;
}

function createRuntime(root: Object3D, animations: AnimationClip[], asset: MascotAssetConfig): Runtime {
  const mixer = new AnimationMixer(root);
  const head = root.getObjectByName(asset.rig.head) ?? null;
  const blinkTargets: Runtime['blinkTargets'] = [];
  root.traverse(object => {
    const mesh = object as Mesh;
    const index = mesh.morphTargetDictionary?.[asset.rig.morphBlink];
    if (index !== undefined && mesh.morphTargetInfluences) blinkTargets.push({ mesh, index });
  });
  const action = (name: string) => { const clip = animations.find(animation => animation.name === name); return clip ? mixer.clipAction(clip) : null; };
  const loops = { idle: action(asset.clips.idle), tailSway: action(asset.clips.tailSway) };
  const scrubbed: Runtime['scrubbed'] = {
    earFlickLeft: action(asset.clips.earFlickLeft), earFlickRight: action(asset.clips.earFlickRight),
    stand: action(asset.clips.stand), jump: action(asset.clips.jump),
    // A blink shape key is preferred; the blink clip is only used when the mesh has no "blink" morph target.
    blink: blinkTargets.length ? null : action(asset.clips.blink),
  };
  for (const loop of Object.values(loops)) loop?.setLoop(LoopRepeat, Infinity).play();
  for (const scrubbedAction of Object.values(scrubbed)) if (scrubbedAction) { scrubbedAction.play(); scrubbedAction.paused = true; scrubbedAction.setEffectiveWeight(0); }
  return { mixer, head, headRest: head?.quaternion.clone() ?? null, blinkTargets, loops, scrubbed, yaw: new Quaternion(), pitch: new Quaternion() };
}

function setInfluence(target: { mesh: Mesh; index: number }, value: number) {
  if (target.mesh.morphTargetInfluences) target.mesh.morphTargetInfluences[target.index] = value;
}

/** Scrub a one-shot clip to the behaviour's normalised progress; idle gestures carry no weight. */
function scrub(action: AnimationAction | null, progress: number | null) {
  if (!action) return;
  if (progress === null) { action.setEffectiveWeight(0); return; }
  action.setEffectiveWeight(1);
  action.time = progress * action.getClip().duration;
}

function reportAssetIssues(root: Object3D, rig: Runtime, asset: MascotAssetConfig) {
  const missing = [
    ...(rig.head ? [] : [`bone "${asset.rig.head}"`]),
    ...(Object.entries({ ...rig.loops, ...rig.scrubbed }) as [keyof MascotAssetConfig['clips'], AnimationAction | null][])
      .filter(([name, value]) => value === null && !(name === 'blink' && rig.blinkTargets.length))
      .map(([name]) => `clip "${asset.clips[name]}"`),
  ];
  if (missing.length) console.warn(`[FLUX mascot] ${asset.url} is missing ${missing.join(', ')}. Those gestures are skipped.`);
  const height = new Box3().setFromObject(root).getSize(new Vector3()).y;
  if (Math.abs(height - asset.sittingHeight) / asset.sittingHeight > 0.25) {
    console.warn(`[FLUX mascot] measured height ${height.toFixed(3)} m differs from declared sitting height ${asset.sittingHeight} m.`);
  }
}
