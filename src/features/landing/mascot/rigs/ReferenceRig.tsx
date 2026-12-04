import { useCallback, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group, Mesh } from 'three';
import type { MascotFrame } from '../mascotBehavior';
import { applyBodyMotion, type MascotFrameSource } from './bodyMotion';

// Temporary reference rig built from primitives. It is NOT the mascot design: it exists so the behaviour,
// camera framing and performance can be verified before the approved GLB is delivered. It uses the same
// conventions the final model must follow (metres, +Y up, facing +Z, origin on the floor, ~0.32 m seated).

const TAIL_SEGMENTS = 7;
const TAIL_LENGTH = 0.034;
const MATTE = { color: '#15151a', roughness: 0.82, metalness: 0 } as const;

export function ReferenceRig({ frameSource }: { frameSource: MascotFrameSource }) {
  const root = useRef<Group>(null);
  const body = useRef<Group>(null);
  const head = useRef<Group>(null);
  const earLeft = useRef<Group>(null);
  const earRight = useRef<Group>(null);
  const eyes = useRef<(Mesh | null)[]>([]);
  const tail = useRef<(Group | null)[]>([]);
  const registerTail = useCallback((index: number, element: Group | null) => { tail.current[index] = element; }, []);

  useFrame(() => {
    const frame = frameSource.current;
    if (!frame || !root.current || !body.current || !head.current) return;
    applyBodyMotion(root.current, frame);
    body.current.scale.set(1, 1 + frame.stand * 0.14 + frame.breath * 0.012, 1);
    head.current.position.y = 0.272 + frame.stand * 0.045;
    head.current.rotation.set(-frame.headPitch, frame.headYaw, 0);
    const blink = frame.blinkProgress === null ? 0 : Math.sin(frame.blinkProgress * Math.PI);
    eyes.current.forEach(eye => { if (eye) eye.scale.y = Math.max(0.08, 1 - blink); });
    applyEar(earLeft.current, 1, frame.earLeftProgress, frame);
    applyEar(earRight.current, -1, frame.earRightProgress, frame);
    tail.current.forEach((segment, index) => {
      if (!segment) return;
      const sway = Math.sin(frame.tailPhase - index * 0.45) * 0.16 * frame.tailAmplitude;
      segment.rotation.z = (index === 0 ? -1.15 : 0.22) + sway;
    });
  });

  return (
    <group ref={root} name="reference-rig">
      <group ref={body} position={[0, 0.02, -0.01]}>
        <mesh position={[0, 0.11, 0]} scale={[1, 1.25, 1.12]} castShadow>
          <sphereGeometry args={[0.095, 32, 24]} />
          <meshStandardMaterial {...MATTE} />
        </mesh>
        <mesh position={[0, 0.19, 0.03]} scale={[0.82, 0.9, 0.82]}>
          <sphereGeometry args={[0.07, 24, 18]} />
          <meshStandardMaterial {...MATTE} />
        </mesh>
      </group>
      <group ref={head} position={[0, 0.272, 0.045]} name="head">
        <mesh scale={[1.06, 0.92, 0.96]}>
          <sphereGeometry args={[0.072, 32, 24]} />
          <meshStandardMaterial {...MATTE} />
        </mesh>
        <group ref={earLeft} position={[0.042, 0.052, -0.006]}><Ear /></group>
        <group ref={earRight} position={[-0.042, 0.052, -0.006]}><Ear /></group>
        {[1, -1].map((side, index) => (
          <mesh key={side} ref={element => { eyes.current[index] = element; }} position={[side * 0.028, 0.008, 0.064]}>
            <sphereGeometry args={[0.011, 16, 12]} />
            <meshStandardMaterial color="#f4f0eb" roughness={0.35} />
          </mesh>
        ))}
      </group>
      <group position={[0.02, 0.03, -0.1]} rotation={[0.35, 0, 0]}>
        <TailChain register={registerTail} />
      </group>
    </group>
  );
}

function Ear() {
  return (
    <mesh position={[0, 0.026, 0]}>
      <coneGeometry args={[0.026, 0.055, 4]} />
      <meshStandardMaterial {...MATTE} />
    </mesh>
  );
}

function TailChain({ register, index = 0 }: { register: (index: number, element: Group | null) => void; index?: number }) {
  if (index >= TAIL_SEGMENTS) return null;
  const radius = 0.012 - index * 0.0008;
  return (
    <group ref={element => register(index, element)} position={[0, index === 0 ? 0 : TAIL_LENGTH, 0]}>
      <mesh position={[0, TAIL_LENGTH / 2, 0]}>
        <capsuleGeometry args={[radius, TAIL_LENGTH * 0.7, 4, 10]} />
        <meshStandardMaterial {...MATTE} />
      </mesh>
      <TailChain register={register} index={index + 1} />
    </group>
  );
}

function applyEar(ear: Group | null, side: 1 | -1, flick: number | null, frame: MascotFrame) {
  if (!ear) return;
  const twitch = flick === null ? 0 : Math.sin(flick * Math.PI * 2) * 0.35;
  ear.rotation.set(-0.12 - frame.earPerk * 0.18, side * twitch, side * (-0.28 + frame.earPerk * 0.1));
}
