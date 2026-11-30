"use client";

import {
  Environment,
  Lightformer,
  PerformanceMonitor,
  useGLTF,
} from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import type { MotionValue } from "motion/react";
import { Suspense, useMemo, useRef, useState } from "react";
import {
  Box3,
  Color,
  DoubleSide,
  Group,
  MathUtils,
  Mesh,
  MeshPhysicalMaterial,
  Vector3,
  type Object3D,
} from "three";

/**
 * The home hero: a real human heart (BodyParts3D © DBCLS, CC BY 4.0) that beats
 * with a lub-dub rhythm and turns as you scroll.
 */

/** Two beats per cycle ("lub-dub"), as a 0..1 envelope. */
function beat(t: number, bpm = 68) {
  const c = (t * bpm) / 60;
  const ph = c - Math.floor(c);
  const g = (x: number, mu: number, s: number) =>
    Math.exp(-((x - mu) ** 2) / (2 * s * s));
  return g(ph, 0.08, 0.035) + 0.6 * g(ph, 0.24, 0.04);
}

function Heart({ progress }: { progress: MotionValue<number> }) {
  const { scene } = useGLTF("/models/heart.glb", false, true);
  const outer = useRef<Group>(null);
  const pump = useRef<Group>(null);
  const model = useMemo(() => {
    const root = scene.clone(true);
    root.traverse((o: Object3D) => {
      if (!(o instanceof Mesh)) return;
      const part = o.name || o.parent?.name || "";
      const coronary = /coronary/.test(part);
      // Heart muscle red; aorta a touch brighter; the venous side and pulmonary trunk deeper and cooler.
      const tone = coronary
        ? "#5e0a12"
        : /aorta/.test(part)
          ? "#b8141f"
          : /pulmonary|vena/.test(part)
            ? "#7c1430"
            : "#a5111d";
      // Geometry arrives smoothed with clean normals (scripts/build-anatomy.mjs).
      o.material = new MeshPhysicalMaterial({
        // Deep, lacquered red with a soft velvet edge: sleek rather than plastic.
        color: new Color(tone),
        roughness: coronary ? 0.32 : 0.2,
        side: DoubleSide,
        metalness: 0,
        clearcoat: 1,
        clearcoatRoughness: 0.05,
        sheen: 0.7,
        sheenRoughness: 0.35,
        sheenColor: new Color("#ff7a88"),
        emissive: new Color("#2a0207"),
        emissiveIntensity: 0.4,
        envMapIntensity: 1.25,
      });
    });
    // Normalise to ~2.3 units tall, centred.
    const box = new Box3().setFromObject(root);
    const size = box.getSize(new Vector3());
    const s = 2.0 / Math.max(size.x, size.y, size.z);
    root.scale.setScalar(s);
    root.position.copy(box.getCenter(new Vector3()).multiplyScalar(-s));
    return root;
  }, [scene]);

  useFrame((state, dt) => {
    const p = progress.get();
    const g = outer.current;
    if (g) {
      g.rotation.y = MathUtils.damp(
        g.rotation.y,
        -0.5 + p * Math.PI * 1.6 + state.pointer.x * 0.25,
        4,
        dt,
      );
      g.rotation.x = MathUtils.damp(
        g.rotation.x,
        0.12 - state.pointer.y * 0.12 + Math.sin(p * Math.PI) * 0.2,
        4,
        dt,
      );
    }
    const b = beat(state.clock.getElapsedTime());
    pump.current?.scale.set(1 + b * 0.055, 1 + b * 0.07, 1 + b * 0.055);
  });

  return (
    <group ref={outer}>
      <group ref={pump}>
        <primitive object={model} />
      </group>
    </group>
  );
}

/** A thin glass orbit ring under the heart. */
function Orbit() {
  const ref = useRef<Mesh>(null);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.z += dt * 0.15;
  });
  return (
    <mesh ref={ref} position={[0, -1.35, 0]} rotation={[Math.PI / 2.15, 0, 0]}>
      <torusGeometry args={[1.55, 0.008, 8, 160]} />
      <meshBasicMaterial color="#ff8a8a" transparent opacity={0.55} />
    </mesh>
  );
}

/** Heart sits right of centre on wide screens and high-centre on phones; it travels a little with scroll. */
function Stage({
  children,
  progress,
}: {
  children: React.ReactNode;
  progress: MotionValue<number>;
}) {
  const ref = useRef<Group>(null);
  useFrame((state, dt) => {
    const g = ref.current;
    if (!g) return;
    const p = progress.get();
    const wide = state.viewport.aspect > 1.1;
    const x = wide
      ? state.viewport.width * (0.2 - Math.sin(p * Math.PI) * 0.05)
      : 0;
    g.position.x = MathUtils.damp(g.position.x, x, 4, dt);
    g.position.y = MathUtils.damp(
      g.position.y,
      wide ? 0.05 : state.viewport.height * 0.16,
      4,
      dt,
    );
    const s = (wide ? 1 : 0.56) * (1 + MathUtils.smoothstep(p, 0.7, 1) * 0.12);
    g.scale.setScalar(MathUtils.damp(g.scale.x, s, 4, dt));
  });
  return <group ref={ref}>{children}</group>;
}

export default function HeartScene({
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
      camera={{ position: [0, 0, 6.2], fov: 36 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
    >
      <PerformanceMonitor
        onDecline={() => setDpr(1)}
        onIncline={() => setDpr(1.5)}
      />
      <ambientLight intensity={0.35} />
      <directionalLight position={[3, 4, 5]} intensity={2.2} />
      <pointLight position={[-3, -1, 3]} intensity={18} color="#ff4d6d" />
      <pointLight position={[3, 2, -3]} intensity={22} color="#93c5fd" />
      <directionalLight position={[0, 2, -5]} intensity={1.6} />
      <Environment resolution={256} frames={1}>
        <Lightformer
          form="rect"
          intensity={3}
          position={[0, 5, -2]}
          scale={[10, 3, 1]}
        />
        <Lightformer
          form="rect"
          intensity={2}
          position={[-5, 1, 2]}
          rotation-y={Math.PI / 2}
          scale={[6, 3, 1]}
          color="#ffd1d1"
        />
        <Lightformer
          form="ring"
          intensity={2.2}
          position={[2, 1, 6]}
          scale={2.5}
        />
      </Environment>
      <Stage progress={progress}>
        <Suspense fallback={null}>
          <Heart progress={progress} />
        </Suspense>
        <Orbit />
      </Stage>
    </Canvas>
  );
}
