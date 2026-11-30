"use client";
/* eslint-disable react-hooks/immutability -- three.js scene objects (meshes, instance matrices) are mutated every frame outside React, by design. */

import {
  Environment,
  Float,
  Lightformer,
  PerformanceMonitor,
} from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import type { MotionValue } from "motion/react";
import { useMemo, useRef, useState } from "react";
import {
  Color,
  CylinderGeometry,
  Group,
  InstancedMesh,
  MathUtils,
  Object3D,
  SphereGeometry,
  Vector3,
} from "three";

const R = 0.62;
const L = 1.6;
const cyl = new CylinderGeometry(R, R, L / 2, 64, 1, true);
const cap = new SphereGeometry(R, 64, 32, 0, Math.PI * 2, 0, Math.PI / 2);
const bead = new SphereGeometry(0.055, 12, 8);
const smallCyl = new CylinderGeometry(0.2, 0.2, 0.13, 32, 1, true);
const smallCap = new SphereGeometry(
  0.2,
  32,
  16,
  0,
  Math.PI * 2,
  0,
  Math.PI / 2,
);

const smooth = (a: number, b: number, x: number) =>
  MathUtils.smoothstep(x, a, b);

/** Deterministic pseudo-random numbers (mulberry32), so the granules land the same way every time. */
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const N_BEADS = 140;
const SEEDS = (() => {
  const r = rng(20261129);
  return Array.from({ length: N_BEADS }, () => {
    const dir = new Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize();
    const home = new Vector3((r() - 0.5) * R * 1.2, -r() * L * 0.45, (r() - 0.5) * R * 1.2);
    return { dir, home, speed: 0.6 + r() * 1.4 };
  });
})();

function Half({
  color,
  flip,
  transmissive,
}: {
  color: string;
  flip?: boolean;
  transmissive?: boolean;
}) {
  const material = transmissive ? (
    // See-through glass without "transmission" (which renders the scene twice per frame).
    <meshPhysicalMaterial
      color={color}
      roughness={0.05}
      metalness={0}
      transparent
      opacity={0.32}
      clearcoat={1}
      clearcoatRoughness={0.04}
      depthWrite={false}
    />
  ) : (
    <meshPhysicalMaterial
      color={color}
      roughness={0.16}
      metalness={0}
      clearcoat={1}
      clearcoatRoughness={0.06}
      sheen={0.5}
      sheenColor="#ffffff"
    />
  );
  return (
    <group rotation={[flip ? Math.PI : 0, 0, 0]}>
      <mesh geometry={cyl} position={[0, L / 4, 0]}>
        {material}
      </mesh>
      <mesh geometry={cap} position={[0, L / 2, 0]}>
        {material}
      </mesh>
    </group>
  );
}

/** The hero capsule: a solid violet half and a glass half full of granules. Scroll splits it open. */
function HeroCapsule({ progress }: { progress: MotionValue<number> }) {
  const root = useRef<Group>(null);
  const top = useRef<Group>(null);
  const bottom = useRef<Group>(null);
  const beads = useRef<InstancedMesh>(null);
  const N = N_BEADS;
  const seeds = SEEDS;
  const tmp = useMemo(() => new Object3D(), []);
  const colors = useMemo(
    () =>
      ["#ffffff", "#ddd6fe", "#fbcfe8", "#fed7aa", "#bfdbfe"].map(
        (c) => new Color(c),
      ),
    [],
  );

  useFrame((state, dt) => {
    const p = progress.get();
    const open = smooth(0.18, 0.42, p) * (1 - smooth(0.72, 0.92, p));
    const g = root.current;
    if (g) {
      // Turn with scroll, lean toward the pointer.
      g.rotation.z = MathUtils.damp(
        g.rotation.z,
        -0.55 + p * 1.4 + state.pointer.x * 0.15,
        4,
        dt,
      );
      g.rotation.x = MathUtils.damp(
        g.rotation.x,
        0.25 + p * 0.6 - state.pointer.y * 0.15,
        4,
        dt,
      );
      g.rotation.y += dt * 0.15;
      const s = 1 + smooth(0.75, 1, p) * 0.15;
      g.scale.setScalar(MathUtils.damp(g.scale.x, s, 5, dt));
    }
    if (top.current)
      top.current.position.y = MathUtils.damp(
        top.current.position.y,
        open * 1.1,
        6,
        dt,
      );
    if (bottom.current)
      bottom.current.position.y = MathUtils.damp(
        bottom.current.position.y,
        -open * 1.1,
        6,
        dt,
      );
    const m = beads.current;
    if (m) {
      const tt = state.clock.getElapsedTime();
      seeds.forEach((sd, i) => {
        const out = open * (1.2 + sd.speed);
        tmp.position.copy(sd.home).addScaledVector(sd.dir, out);
        tmp.position.y +=
          -open * 0.6 + Math.sin(tt * sd.speed + i) * 0.04 * open;
        tmp.scale.setScalar(0.7 + open * 0.6);
        tmp.updateMatrix();
        m.setMatrixAt(i, tmp.matrix);
      });
      m.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group ref={root}>
      <group ref={top}>
        <Half color="#7c3aed" />
      </group>
      <group ref={bottom}>
        <Half color="#f5f3ff" flip transmissive />
        <instancedMesh ref={beads} args={[bead, undefined, N]}>
          <meshPhysicalMaterial roughness={0.35} clearcoat={0.6} />
        </instancedMesh>
      </group>
      <BeadColors mesh={beads} colors={colors} n={N} />
    </group>
  );
}

/** Colour each granule once. */
function BeadColors({
  mesh,
  colors,
  n,
}: {
  mesh: React.RefObject<InstancedMesh | null>;
  colors: Color[];
  n: number;
}) {
  const done = useRef(false);
  useFrame(() => {
    const m = mesh.current;
    if (done.current || !m) return;
    for (let i = 0; i < n; i++) m.setColorAt(i, colors[i % colors.length]!);
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    done.current = true;
  });
  return null;
}

function SmallPill({
  pos,
  a,
  speed,
}: {
  pos: [number, number, number];
  a: string;
  speed: number;
}) {
  return (
    <Float speed={speed} rotationIntensity={1.2} floatIntensity={1.4}>
      <group position={pos} rotation={[speed * 1.7, speed * 2.3, speed * 3.1]}>
        {[a, "#f8fafc"].map((c, i) => (
          <group key={i} rotation={[i ? Math.PI : 0, 0, 0]}>
            <mesh geometry={smallCyl} position={[0, 0.065, 0]}>
              <meshPhysicalMaterial
                color={c}
                roughness={0.18}
                clearcoat={1}
                clearcoatRoughness={0.08}
              />
            </mesh>
            <mesh geometry={smallCap} position={[0, 0.13, 0]}>
              <meshPhysicalMaterial
                color={c}
                roughness={0.18}
                clearcoat={1}
                clearcoatRoughness={0.08}
              />
            </mesh>
          </group>
        ))}
      </group>
    </Float>
  );
}

/** The scene sits right of centre on wide screens and centred on phones. */
function Stage({ children }: { children: React.ReactNode }) {
  const ref = useRef<Group>(null);
  useFrame((state, dt) => {
    const g = ref.current;
    if (!g) return;
    const wide = state.viewport.aspect > 1.1;
    g.position.x = MathUtils.damp(
      g.position.x,
      wide ? state.viewport.width * 0.2 : 0,
      4,
      dt,
    );
    g.position.y = MathUtils.damp(
      g.position.y,
      wide ? 0 : state.viewport.height * 0.14,
      4,
      dt,
    );
    g.scale.setScalar(MathUtils.damp(g.scale.x, wide ? 1 : 0.72, 4, dt));
  });
  return <group ref={ref}>{children}</group>;
}

export default function StoryScene({
  progress,
  active,
}: {
  progress: MotionValue<number>;
  active: boolean;
}) {
  const [dpr, setDpr] = useState(1.25);
  return (
    <Canvas
      dpr={dpr}
      frameloop={active ? "always" : "never"}
      camera={{ position: [0, 0, 6.5], fov: 38 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
    >
      <PerformanceMonitor
        onDecline={() => setDpr(1)}
        onIncline={() => setDpr(1.5)}
      />
      <ambientLight intensity={0.4} />
      <directionalLight position={[4, 5, 6]} intensity={1.8} />
      <pointLight position={[-4, -2, 3]} intensity={30} color="#db2777" />
      <pointLight position={[4, 2, -2]} intensity={25} color="#2563eb" />
      <Environment resolution={256} frames={1}>
        <Lightformer
          form="rect"
          intensity={3}
          position={[0, 5, -3]}
          scale={[12, 3, 1]}
        />
        <Lightformer
          form="rect"
          intensity={2.2}
          position={[-6, 1, 2]}
          rotation-y={Math.PI / 2}
          scale={[6, 3, 1]}
          color="#c4b5fd"
        />
        <Lightformer
          form="rect"
          intensity={2}
          position={[6, 0, 2]}
          rotation-y={-Math.PI / 2}
          scale={[6, 3, 1]}
          color="#fdba74"
        />
        <Lightformer
          form="ring"
          intensity={2.5}
          position={[0, 0, 6]}
          scale={3}
        />
      </Environment>
      <Stage>
        <HeroCapsule progress={progress} />
        <SmallPill pos={[-2.2, 1.5, -1.5]} a="#ef4444" speed={1.3} />
        <SmallPill pos={[2.1, 1.7, -1]} a="#2563eb" speed={1.1} />
        <SmallPill pos={[2.3, -1.6, -0.5]} a="#f97316" speed={1.5} />
        <SmallPill pos={[-1.9, -1.7, -0.8]} a="#ec4899" speed={1.2} />
        <SmallPill pos={[0.2, 2.3, -2]} a="#06b6d4" speed={1.4} />
      </Stage>
    </Canvas>
  );
}
