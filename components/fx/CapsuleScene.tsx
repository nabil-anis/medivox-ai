"use client";

import { Environment, Float, Lightformer, PerformanceMonitor } from "@react-three/drei";
import { Canvas, useFrame, type ThreeEvent } from "@react-three/fiber";
import { useMemo, useRef, useState } from "react";
import { CylinderGeometry, Group, MathUtils, SphereGeometry } from "three";

type Pill = { pos: [number, number, number]; rot: [number, number, number]; scale: number; a: string; b: string; speed: number };

/** Capsules in the four tool colours, plus pink, cyan and gold for energy. */
const PILLS: Pill[] = [
  { pos: [0.6, 0.1, 0.6], rot: [0.3, 0.2, -0.9], scale: 1.35, a: "#7c3aed", b: "#f5f3ff", speed: 1 },
  { pos: [-2.1, 1.25, -0.6], rot: [0.6, 0.4, 0.7], scale: 0.85, a: "#ef4444", b: "#fff1f2", speed: 1.4 },
  { pos: [2.5, 1.55, -1.2], rot: [-0.4, 0.2, 1.2], scale: 0.8, a: "#2563eb", b: "#eff6ff", speed: 1.2 },
  { pos: [2.3, -1.35, 0.2], rot: [0.2, -0.3, -0.3], scale: 0.95, a: "#f97316", b: "#fff7ed", speed: 0.9 },
  { pos: [-1.7, -1.4, 0.4], rot: [0.9, 0.1, 1.4], scale: 0.75, a: "#ec4899", b: "#fdf2f8", speed: 1.6 },
  { pos: [-0.3, 2.0, -1.8], rot: [0.1, 0.8, 0.4], scale: 0.6, a: "#06b6d4", b: "#ecfeff", speed: 1.3 },
  { pos: [0.4, -2.1, -1.5], rot: [-0.5, 0.4, 0.9], scale: 0.6, a: "#eab308", b: "#fefce8", speed: 1.1 },
];

const R = 0.42;
const L = 1.05;
// Half a capsule: a cylinder plus a hemisphere cap (shared geometries for all pills).
const cyl = new CylinderGeometry(R, R, L / 2, 48, 1, true);
const cap = new SphereGeometry(R, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2);

function Half({ color, flip }: { color: string; flip?: boolean }) {
  const mat = (
    <meshPhysicalMaterial color={color} roughness={0.18} metalness={0} clearcoat={1} clearcoatRoughness={0.08} sheen={0.4} sheenColor="#ffffff" />
  );
  return (
    <group rotation={[flip ? Math.PI : 0, 0, 0]}>
      <mesh geometry={cyl} position={[0, L / 4, 0]}>
        {mat}
      </mesh>
      <mesh geometry={cap} position={[0, L / 2, 0]}>
        {mat}
      </mesh>
    </group>
  );
}

function Capsule({ p }: { p: Pill }) {
  const ref = useRef<Group>(null);
  const spin = useRef(0);
  const [hover, setHover] = useState(false);
  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    // Click: a quick spin that eases out. Hover: a little swell.
    spin.current = MathUtils.damp(spin.current, 0, 3, dt);
    g.rotation.y += spin.current * dt;
    const s = p.scale * (hover ? 1.12 : 1);
    g.scale.setScalar(MathUtils.damp(g.scale.x, s, 8, dt));
  });
  return (
    <Float speed={p.speed} rotationIntensity={0.8} floatIntensity={1.1}>
      <group
        ref={ref}
        position={p.pos}
        rotation={p.rot}
        scale={p.scale}
        onPointerOver={(e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          setHover(true);
          document.body.style.cursor = "grab";
        }}
        onPointerOut={() => {
          setHover(false);
          document.body.style.cursor = "";
        }}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          spin.current = 28;
        }}
      >
        <Half color={p.a} />
        <Half color={p.b} flip />
      </group>
    </Float>
  );
}

/** The whole field turns gently toward the pointer; it sits right of the text on wide screens and below it on phones. */
function Rig({ children }: { children: React.ReactNode }) {
  const ref = useRef<Group>(null);
  useFrame((state, dt) => {
    const g = ref.current;
    if (!g) return;
    const wide = state.viewport.aspect > 1.1;
    const tx = wide ? state.viewport.width * 0.22 : 0;
    const ty = wide ? 0 : -state.viewport.height * 0.3;
    const sc = wide ? 1 : 0.62;
    g.position.x = MathUtils.damp(g.position.x, tx, 4, dt);
    g.position.y = MathUtils.damp(g.position.y, ty, 4, dt);
    g.scale.setScalar(MathUtils.damp(g.scale.x, sc, 4, dt));
    g.rotation.y = MathUtils.damp(g.rotation.y, state.pointer.x * 0.45, 3, dt);
    g.rotation.x = MathUtils.damp(g.rotation.x, -state.pointer.y * 0.3, 3, dt);
  });
  return <group ref={ref}>{children}</group>;
}

export default function CapsuleScene({ active }: { active: boolean }) {
  const [dpr, setDpr] = useState(1.75);
  const pills = useMemo(() => PILLS, []);
  return (
    <Canvas
      dpr={dpr}
      frameloop={active ? "always" : "never"}
      camera={{ position: [0, 0, 7], fov: 40 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      style={{ background: "transparent" }}
    >
      <PerformanceMonitor onDecline={() => setDpr(1)} onIncline={() => setDpr(2)} />
      <ambientLight intensity={0.5} />
      <directionalLight position={[4, 6, 6]} intensity={1.6} />
      {/* Studio light generated in code (no image files), reflected in the clear-coat. */}
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={3} position={[0, 5, -4]} scale={[12, 3, 1]} color="#ffffff" />
        <Lightformer form="rect" intensity={2} position={[-6, 1, 2]} rotation-y={Math.PI / 2} scale={[6, 3, 1]} color="#c4b5fd" />
        <Lightformer form="rect" intensity={2} position={[6, 0, 2]} rotation-y={-Math.PI / 2} scale={[6, 3, 1]} color="#fdba74" />
        <Lightformer form="ring" intensity={2.5} position={[0, 0, 6]} scale={3} color="#ffffff" />
      </Environment>
      <Rig>
        {pills.map((p, i) => (
          <Capsule key={i} p={p} />
        ))}
      </Rig>
    </Canvas>
  );
}
