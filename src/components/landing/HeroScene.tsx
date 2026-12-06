"use client";

import { useMemo, useRef, useSyncExternalStore } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer, RoundedBox } from "@react-three/drei";
import * as THREE from "three";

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

const REST_POSE: [number, number, number] = [0.5, 0.65, 0];

/** A glossy cube that tumbles on all three axes, with a lighter wireframe cage tumbling the other way. */
function Cube({ still }: { still: boolean }) {
  const lean = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const cage = useRef<THREE.Group>(null);
  const edges = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(3.05, 3.05, 3.05)), []);

  useFrame(({ clock, pointer }, delta) => {
    if (still || !lean.current || !body.current || !cage.current) return;
    const t = clock.elapsedTime;
    // Each axis speeds up, slows, and reverses on its own slow cycle, so the spin keeps changing direction.
    body.current.rotation.x += delta * 0.55 * Math.sin(t * 0.31);
    body.current.rotation.y += delta * (0.45 + 0.5 * Math.sin(t * 0.17 + 1));
    body.current.rotation.z += delta * 0.5 * Math.sin(t * 0.23 + 2);
    cage.current.rotation.x -= delta * 0.4 * Math.sin(t * 0.27 + 0.5);
    cage.current.rotation.y -= delta * 0.7;
    cage.current.rotation.z += delta * 0.35 * Math.sin(t * 0.19 + 3);
    // The whole piece leans toward the pointer, eased so it never snaps.
    lean.current.rotation.x = THREE.MathUtils.damp(lean.current.rotation.x, -pointer.y * 0.35, 3, delta);
    lean.current.rotation.y = THREE.MathUtils.damp(lean.current.rotation.y, pointer.x * 0.35, 3, delta);
    lean.current.position.y = Math.sin(t * 0.9) * 0.08;
  });

  return (
    <group ref={lean}>
      <group ref={body} rotation={REST_POSE}>
        <RoundedBox args={[2.6, 2.6, 2.6]} radius={0.28} smoothness={6}>
          <meshPhysicalMaterial color="#ff8a3d" roughness={0.14} metalness={0.5} clearcoat={1} clearcoatRoughness={0.08} emissive="#ff3b14" emissiveIntensity={0.18} />
        </RoundedBox>
      </group>
      <group ref={cage} rotation={REST_POSE}>
        <lineSegments geometry={edges}>
          <lineBasicMaterial color="#ffd2a1" transparent opacity={0.35} />
        </lineSegments>
      </group>
    </group>
  );
}

export default function HeroScene() {
  const still = useReducedMotion();
  return (
    <Canvas dpr={[1, 1.75]} camera={{ position: [0, 0, 7.4], fov: 38 }} gl={{ antialias: true, alpha: true }} aria-hidden>
      <ambientLight intensity={0.5} />
      <directionalLight position={[3, 4, 5]} intensity={2.2} />
      <Cube still={still} />
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={4} position={[0, 4, 3]} scale={[8, 2, 1]} color="#fff1e0" />
        <Lightformer form="rect" intensity={2.5} position={[-5, 0, 2]} scale={[2, 6, 1]} color="#ffb36b" />
        <Lightformer form="rect" intensity={3} position={[0, 0, 6]} scale={[6, 6, 1]} color="#ffd9b0" />
        <Lightformer form="rect" intensity={2} position={[5, -2, 1]} scale={[2, 5, 1]} color="#ff5a2a" />
      </Environment>
    </Canvas>
  );
}
