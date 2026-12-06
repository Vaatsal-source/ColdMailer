"use client";

import { useRef, useSyncExternalStore } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import * as THREE from "three";

/** Four arms reaching out from a shared centre: one outreach, many people. */
const ANGLES = [45, 135, 225, 315].map((d) => THREE.MathUtils.degToRad(d));

/** True when the visitor's system asks for less motion. The scene then holds still. */
const REDUCED = "(prefers-reduced-motion: reduce)";

function subscribeToMotionPreference(onChange: () => void) {
  const q = window.matchMedia(REDUCED);
  q.addEventListener("change", onChange);
  return () => q.removeEventListener("change", onChange);
}

function useReducedMotion() {
  return useSyncExternalStore(subscribeToMotionPreference, () => window.matchMedia(REDUCED).matches, () => false);
}

function Arm({ angle, phase, still }: { angle: number; phase: number; still: boolean }) {
  const ref = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (!ref.current || still) return;
    // The arm breathes in and out along its own axis.
    const reach = 0.5 + 0.06 * Math.sin(clock.elapsedTime * 1.1 + phase);
    ref.current.position.y = reach;
  });

  return (
    <group rotation={[0, 0, angle - Math.PI / 2]}>
      <group ref={ref}>
        <mesh position={[0, 0.85, 0]}>
          <cylinderGeometry args={[0.07, 0.07, 1.4, 32]} />
          <meshPhysicalMaterial color="#ff7a1f" roughness={0.28} clearcoat={1} clearcoatRoughness={0.15} />
        </mesh>
        <mesh position={[0, 1.7, 0]}>
          <sphereGeometry args={[0.36, 64, 64]} />
          <meshPhysicalMaterial color="#ff7a1f" roughness={0.22} clearcoat={1} clearcoatRoughness={0.1} />
        </mesh>
      </group>
    </group>
  );
}

function Rig({ still }: { still: boolean }) {
  const group = useRef<THREE.Group>(null);

  useFrame(({ pointer, clock }, delta) => {
    if (!group.current || still) return;
    const g = group.current;
    // Ease toward the pointer so the mark feels weighty rather than twitchy.
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, pointer.x * 0.5, 3, delta);
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, -pointer.y * 0.35, 3, delta);
    g.rotation.z = Math.sin(clock.elapsedTime * 0.3) * 0.04;
  });

  return (
    <group ref={group}>
      {ANGLES.map((a, i) => (
        <Arm key={a} angle={a} phase={i * 1.3} still={still} />
      ))}
    </group>
  );
}

export default function HeroScene() {
  const still = useReducedMotion();
  return (
    <Canvas
      dpr={[1, 1.75]}
      camera={{ position: [0, 0, 7.4], fov: 38 }}
      gl={{ antialias: true, alpha: true }}
      aria-hidden
    >
      <ambientLight intensity={0.5} />
      <directionalLight position={[3, 4, 5]} intensity={2.2} />
      {/* Studio-style reflections without downloading an HDR file. */}
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={4} position={[0, 4, 3]} scale={[8, 2, 1]} />
        <Lightformer form="rect" intensity={2} position={[-5, 0, 2]} scale={[2, 6, 1]} color="#ffd2a1" />
        <Lightformer form="ring" intensity={2} position={[4, -2, 3]} scale={3} color="#ff5a2a" />
      </Environment>
      <Rig still={still} />
    </Canvas>
  );
}
