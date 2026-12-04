import { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import type { MotionValue } from 'motion/react';
import { MascotBehavior, type GazeTarget } from './mascotBehavior';
import type { MascotAssetConfig } from './mascotAsset';
import type { CharacterLighting } from './characterScenes';
import { ReferenceRig } from './rigs/ReferenceRig';
import { GltfMascot } from './rigs/GltfMascot';
import { MascotFrameSlot, type MascotFrameSource } from './rigs/bodyMotion';

// Lazily loaded WebGL chunk: three.js, Fiber and Drei never ship in the initial bundle.

export interface MascotCanvasProps {
  mode: 'model' | 'reference';
  asset: MascotAssetConfig | null;
  /** Hero visible and tab visible. The render loop stops completely otherwise. */
  running: boolean;
  sceneIndex: number;
  focus: GazeTarget;
  scroll: MotionValue<number>;
  /** Scene-matched light colours (same values as the static stills). */
  lighting: CharacterLighting;
  onReady: () => void;
  onFailure: () => void;
}

/** ¾ rear view: the camera sits behind and to the right, the character faces +Z toward the footage. */
// Framed so a 0.32 m seated character fills roughly half the stage height with its feet near the approved
// contact-shadow line (16 % above the stage bottom).
const CAMERA = { fov: 30, position: [0.66, 0.6, -1.08] as [number, number, number], near: 0.05, far: 10 };
const LOOK_AT: [number, number, number] = [0, 0.235, 0];

export default function MascotCanvas({ mode, asset, running, sceneIndex, focus, scroll, lighting, onReady, onFailure }: MascotCanvasProps) {
  const [dpr, setDpr] = useState(1.75);
  return (
    <Canvas
      frameloop={running ? 'always' : 'never'}
      dpr={[1, dpr]}
      camera={CAMERA}
      gl={{ alpha: true, antialias: true, powerPreference: 'low-power' }}
      onCreated={({ gl, camera }) => {
        camera.lookAt(...LOOK_AT);
        gl.domElement.addEventListener('webglcontextlost', event => { event.preventDefault(); onFailure(); }, { once: true });
      }}
      aria-hidden
    >
      <PerformanceMonitor onDecline={() => setDpr(1)} />
      <hemisphereLight args={['#c9c3ba', '#0b0b0d', 0.35]} />
      {/* The city is ahead of the character (+Z): key and city rim come from there, tinted per scene; fill and a soft
          back light keep the charcoal body readable from the camera side. */}
      <directionalLight position={[-1.0, 1.6, 2.0]} intensity={lighting.key.intensity * 1.5} color={lighting.key.color} />
      <directionalLight position={[-0.4, 1.2, 1.6]} intensity={lighting.cityRim.intensity * 1.6} color={lighting.cityRim.color} />
      <directionalLight position={[1.6, 1.0, 1.2]} intensity={lighting.fill.intensity} color={lighting.fill.color} />
      <directionalLight position={[0.6, 1.4, -1.6]} intensity={lighting.rim.intensity} color={lighting.rim.color} />
      <Driver sceneIndex={sceneIndex} focus={focus} scroll={scroll} onReady={onReady}>
        {source => mode === 'model' && asset ? <GltfMascot asset={asset} frameSource={source} /> : <ReferenceRig frameSource={source} />}
      </Driver>
    </Canvas>
  );
}

/** Runs the pure behaviour once per frame and exposes the result to the mounted rig. */
function Driver({ sceneIndex, focus, scroll, onReady, children }: {
  sceneIndex: number; focus: GazeTarget; scroll: MotionValue<number>; onReady: () => void;
  children: (source: MascotFrameSource) => React.ReactNode;
}) {
  const [behavior] = useState(() => new MascotBehavior());
  const [source] = useState(() => new MascotFrameSlot());
  const inputs = useRef({ sceneIndex, focus });
  const reported = useRef(false);
  const clock = useThree(state => state.clock);
  useEffect(() => { inputs.current = { sceneIndex, focus }; }, [sceneIndex, focus]);

  // Priority -1 runs before the rigs' own frame callbacks without taking over rendering.
  useFrame((_, delta) => {
    source.set(behavior.update({ time: clock.elapsedTime, delta: Math.min(delta, 0.1), scroll: scroll.get(),
      sceneIndex: inputs.current.sceneIndex, focus: inputs.current.focus }));
    if (!reported.current) { reported.current = true; requestAnimationFrame(onReady); }
  }, -1);

  return children(source);
}
