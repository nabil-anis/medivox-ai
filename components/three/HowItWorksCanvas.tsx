"use client";

import { AdaptiveDpr, ContactShadows, Environment, Lightformer, Line, OrbitControls, PerformanceMonitor } from "@react-three/drei";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Vector3, type Group, type Mesh, type MeshStandardMaterial } from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { STEPS, type LabelSpec, type Pipeline } from "./steps";
import { wobbleParams } from "./wobbleSound";

const ACCENT = "#3B54E6";
const SOFT = "#9FD9D4";
const INK = "#5B6280";
const PAPER = "#F6F4FF";
const GREY = "#B6BBD0";

export interface CanvasProps {
  pipeline: Pipeline;
  step: number;
  wobble: number;
  reduced: boolean;
  resetToken: number;
  dark: boolean;
  /** false when the canvas is scrolled off-screen: rendering pauses to save battery. */
  visible: boolean;
  onSelect: (id: string) => void;
  /** Labels drawn as normal DOM elements over the canvas; their positions are updated every frame. */
  labels: LabelSpec[];
  labelEls: React.RefObject<Map<string, HTMLElement>>;
}

/** Projects each label's 3D anchor to screen space and moves its DOM element there. */
function LabelProjector({ labels, labelEls }: { labels: LabelSpec[]; labelEls: React.RefObject<Map<string, HTMLElement>> }) {
  const { camera, size, invalidate } = useThree();
  const v = useMemo(() => new Vector3(), []);
  useEffect(() => invalidate(), [labels, invalidate]);
  useFrame(() => {
    for (const l of labels) {
      const el = labelEls.current?.get(l.id);
      if (!el) continue;
      v.set(...l.position).project(camera);
      const visible = v.z < 1 && v.x > -1.1 && v.x < 1.1 && v.y > -1.1 && v.y < 1.1;
      el.style.opacity = visible ? "1" : "0";
      el.style.transform = `translate(-50%, -50%) translate(${((v.x + 1) / 2) * size.width}px, ${((1 - v.y) / 2) * size.height}px)`;
    }
  });
  return null;
}

/* ------------------------------------------------------------------ */
/* Shared helpers                                                     */
/* ------------------------------------------------------------------ */

/** Smoothly moves the camera to each step's view, then leaves the user free to orbit. */
function CameraRig({ pipeline, step, resetToken, reduced }: { pipeline: Pipeline; step: number; resetToken: number; reduced: boolean }) {
  const { camera } = useThree();
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null;
  const goal = useRef<{ pos: Vector3; target: Vector3 } | null>(null);
  const vel = useRef({ pos: new Vector3(), target: new Vector3() });
  const steps = STEPS[pipeline];

  useEffect(() => {
    const s = steps[step] ?? steps[0]!;
    goal.current = { pos: new Vector3(...s.camera), target: new Vector3(...s.target) };
    if (reduced && controls) {
      camera.position.copy(goal.current.pos);
      controls.target.copy(goal.current.target);
      controls.update();
      goal.current = null;
    }
  }, [steps, step, resetToken, reduced, camera, controls]);

  useFrame((_, dt) => {
    if (!goal.current || !controls) return;
    // Critically damped spring: starts gently, never overshoots, no jerk on retarget.
    const h = Math.min(dt, 1 / 30);
    const omega = 3.2;
    const spring = (cur: Vector3, to: Vector3, v: Vector3) => {
      const ax = to.clone().sub(cur).multiplyScalar(omega * omega).sub(v.clone().multiplyScalar(2 * omega));
      v.addScaledVector(ax, h);
      cur.addScaledVector(v, h);
    };
    spring(camera.position, goal.current.pos, vel.current.pos);
    spring(controls.target, goal.current.target, vel.current.target);
    controls.update();
    if (camera.position.distanceTo(goal.current.pos) < 0.02 && controls.target.distanceTo(goal.current.target) < 0.02) {
      goal.current = null;
      vel.current.pos.set(0, 0, 0);
      vel.current.target.set(0, 0, 0);
    }
  });
  return null;
}

/** Wraps an object: dims it when not part of the current step, makes it clickable. */
function Selectable({ id, active, onSelect, children }: { id: string; active: boolean; onSelect: (id: string) => void; children: ReactNode; label?: string }) {
  const ref = useRef<Group>(null);
  const [hover, setHover] = useState(false);
  useEffect(() => {
    ref.current?.traverse((o) => {
      const m = (o as Mesh).material as MeshStandardMaterial | undefined;
      if (m && "opacity" in m) {
        // Remember each material's own opacity so see-through parts stay see-through.
        if (m.userData.baseOpacity === undefined) m.userData.baseOpacity = m.opacity;
        m.transparent = true;
        m.opacity = (m.userData.baseOpacity as number) * (active ? 1 : 0.28);
        if ("emissive" in m && m.emissive) m.emissiveIntensity = hover ? 0.35 : active ? 0.12 : 0;
      }
    });
  }, [active, hover]);
  return (
    <group
      ref={ref}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        onSelect(id);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHover(true);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        setHover(false);
        document.body.style.cursor = "";
      }}
    >
      {children}
    </group>
  );
}

function Mat({ color, ...rest }: { color: string; flatShading?: boolean }) {
  return <meshPhysicalMaterial color={color} emissive={color} emissiveIntensity={0} roughness={0.32} clearcoat={0.8} clearcoatRoughness={0.18} {...rest} />;
}

/* ------------------------------------------------------------------ */
/* Voice pipeline                                                     */
/* ------------------------------------------------------------------ */

function Head({ step, reduced, onSelect }: { step: number; reduced: boolean; onSelect: (id: string) => void }) {
  const left = useRef<Mesh>(null);
  const right = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (reduced) return;
    const open = 0.05 + 0.06 * Math.abs(Math.sin(clock.getElapsedTime() * (step === 0 ? 14 : 6)));
    if (left.current) left.current.position.x = -0.13 - open;
    if (right.current) right.current.position.x = 0.13 + open;
  });
  return (
    <group position={[-5.6, 0, 0]}>
      <Selectable id="head" active={step === 0} onSelect={onSelect} label="Head and throat">
        <mesh position={[0, 1.7, 0]}>
          <sphereGeometry args={[0.85, 32, 24]} />
          <Mat color={SOFT} />
        </mesh>
        <mesh position={[0.62, 1.55, 0]} rotation={[0, 0, -0.3]}>
          <coneGeometry args={[0.18, 0.4, 16]} />
          <Mat color={SOFT} />
        </mesh>
        <mesh position={[0, 0.45, 0]}>
          <cylinderGeometry args={[0.38, 0.42, 1.2, 24, 1, true]} />
          <meshStandardMaterial color={SOFT} transparent opacity={0.3} side={2} depthWrite={false} />
        </mesh>
      </Selectable>
      <Selectable id="folds" active={step === 0 || step === 3} onSelect={onSelect} label="Vocal folds">
        <mesh ref={left} position={[-0.18, 0.45, 0]}>
          <boxGeometry args={[0.26, 0.16, 0.6]} />
          <Mat color={ACCENT} />
        </mesh>
        <mesh ref={right} position={[0.18, 0.45, 0]}>
          <boxGeometry args={[0.26, 0.16, 0.6]} />
          <Mat color={ACCENT} />
        </mesh>
      </Selectable>
    </group>
  );
}

function Waves({ step, reduced, onSelect }: { step: number; reduced: boolean; onSelect: (id: string) => void }) {
  const group = useRef<Group>(null);
  useFrame(({ clock }) => {
    const t = reduced ? 0.5 : clock.getElapsedTime();
    group.current?.children.forEach((c, i) => {
      const p = (t * 0.5 + i / 4) % 1;
      c.position.x = p * 2.2;
      c.scale.setScalar(0.3 + p * 0.9);
    });
  });
  return (
    <group position={[-4.8, 1.55, 0]}>
      <Selectable id="waves" active={step === 1} onSelect={onSelect} label="Sound waves">
        <group ref={group}>
          {[0, 1, 2, 3].map((i) => (
            <mesh key={i} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.5, 0.03, 8, 40, Math.PI]} />
              <Mat color={ACCENT} />
            </mesh>
          ))}
        </group>
      </Selectable>
    </group>
  );
}

function Microphone({ step, onSelect }: { step: number; onSelect: (id: string) => void }) {
  return (
    <group position={[-2.2, 0, 0]}>
      <Selectable id="mic" active={step === 1} onSelect={onSelect} label="Microphone">
        <mesh position={[0, 1.55, 0]} rotation={[0, 0, Math.PI / 2]}>
          <capsuleGeometry args={[0.22, 0.35, 8, 16]} />
          <Mat color={INK} />
        </mesh>
        <mesh position={[0, 0.7, 0]}>
          <cylinderGeometry args={[0.04, 0.04, 1.5, 12]} />
          <Mat color={INK} />
        </mesh>
        <mesh position={[0, -0.05, 0]}>
          <cylinderGeometry args={[0.35, 0.4, 0.08, 24]} />
          <Mat color={INK} />
        </mesh>
      </Selectable>
    </group>
  );
}

/** Builds a waveform with jitter (timing) and shimmer (height) wobble from a fixed seed. */
function wobblyWave(amount: number, cycles = 7, width = 3.2, phase = 0): [number, number, number][] {
  const { jitter, shimmer } = wobbleParams(amount);
  let seed = 99;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  // Exaggerate the visual wobble so it is visible at screen size.
  const periods = Array.from({ length: cycles }, () => 1 + 6 * jitter * (2 * rand() - 1));
  const amps = Array.from({ length: cycles }, () => 1 + 2 * shimmer * (2 * rand() - 1));
  const total = periods.reduce((a, b) => a + b, 0);
  const pts: [number, number, number][] = [];
  let x0 = 0;
  periods.forEach((p, c) => {
    const w = (p / total) * width;
    for (let k = 0; k <= 24; k++) {
      const u = k / 24;
      const ph = 2 * Math.PI * u + phase;
      const v = 0.42 * amps[c]! * (Math.sin(ph) * 0.8 + Math.sin(2 * ph) * 0.25);
      pts.push([x0 + u * w - width / 2, v, 0]);
    }
    x0 += w;
  });
  return pts;
}

function WaveToBars({ step, wobble, reduced, onSelect }: { step: number; wobble: number; reduced: boolean; onSelect: (id: string) => void }) {
  const bars = useRef<Group>(null);
  const points = useMemo(() => wobblyWave(step === 3 ? wobble : 0), [step, wobble]);
  const heights = useMemo(() => Array.from({ length: 12 }, (_, i) => Math.max(0.12, 1.4 * Math.exp(-i * 0.28) * (i % 2 === 0 ? 1 : 0.7))), []);
  useFrame(({ clock }) => {
    if (reduced) return;
    const t = clock.getElapsedTime();
    bars.current?.children.forEach((c, i) => {
      const h = heights[i]! * (0.85 + 0.15 * Math.sin(t * 2 + i));
      c.scale.y = h;
      c.position.y = h / 2;
    });
  });
  const highlight = step === 3;
  return (
    <group position={[0.6, 0, 0]}>
      <Selectable id="waveform" active={step === 2 || step === 3} onSelect={onSelect} label="Waveform">
        <group position={[0, 1.55, 0]}>
          <mesh position={[0, 0, -0.05]}>
            <planeGeometry args={[3.6, 1.4]} />
            <meshStandardMaterial color={PAPER} />
          </mesh>
          <Line points={points} color={highlight ? ACCENT : "#2A2F4A"} lineWidth={highlight ? 3 : 2} />
        </group>
      </Selectable>
      <Selectable id="bars" active={step === 2} onSelect={onSelect} label="Frequency bars">
        <group ref={bars} position={[-1.5, -0.1, 0]}>
          {heights.map((h, i) => (
            <mesh key={i} position={[i * 0.27, h / 2, 0]} scale={[1, h, 1]}>
              <boxGeometry args={[0.17, 1, 0.17]} />
              <Mat color={i % 2 === 0 ? ACCENT : INK} />
            </mesh>
          ))}
        </group>
      </Selectable>
    </group>
  );
}

function Flow({ from, to, active, reduced, color = ACCENT, count = 6 }: { from: [number, number, number]; to: [number, number, number]; active: boolean; reduced: boolean; color?: string; count?: number }) {
  const group = useRef<Group>(null);
  const a = useMemo(() => new Vector3(...from), [from]);
  const b = useMemo(() => new Vector3(...to), [to]);
  useFrame(({ clock }) => {
    const t = reduced ? 0.3 : clock.getElapsedTime();
    group.current?.children.forEach((c, i) => {
      const p = (t * 0.45 + i / count) % 1;
      c.position.lerpVectors(a, b, p);
      c.position.y += Math.sin(p * Math.PI) * 0.5;
    });
  });
  if (!active) return null;
  return (
    <group ref={group}>
      {Array.from({ length: count }, (_, i) => (
        <mesh key={i}>
          <sphereGeometry args={[0.07, 12, 12]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.5} />
        </mesh>
      ))}
    </group>
  );
}

function AiNode({ position, active, reduced, onSelect, busy }: { position: [number, number, number]; active: boolean; reduced: boolean; onSelect: (id: string) => void; busy: boolean }) {
  const ref = useRef<Mesh>(null);
  useFrame((_, dt) => {
    if (reduced || !ref.current) return;
    const speed = busy ? 1.6 : 0.3;
    ref.current.rotation.y += dt * speed;
    ref.current.rotation.x += dt * speed * 0.4;
  });
  return (
    <group position={position}>
      <Selectable id="ai" active={active} onSelect={onSelect} label="AI node">
        <mesh ref={ref}>
          <icosahedronGeometry args={[0.7, 0]} />
          <Mat color={ACCENT} flatShading />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.05, 0.02, 8, 64]} />
          <Mat color={INK} />
        </mesh>
      </Selectable>
    </group>
  );
}

function ResultCard({ step, reduced, onSelect }: { step: number; reduced: boolean; onSelect: (id: string) => void }) {
  const ref = useRef<Group>(null);
  const shown = step >= 5;
  useFrame((_, dt) => {
    if (!ref.current) return;
    const goal = shown ? 1 : 0.001;
    const s = reduced ? goal : ref.current.scale.x + (goal - ref.current.scale.x) * Math.min(1, dt * 5);
    ref.current.scale.setScalar(s);
  });
  return (
    <group position={[6.1, 0.8, 0]} ref={ref} scale={0.001}>
      <Selectable id="card" active={shown} onSelect={onSelect} label="Result card">
        <mesh>
          <boxGeometry args={[1.9, 2.3, 0.06]} />
          <Mat color={PAPER} />
        </mesh>
        <mesh position={[0, 0.85, 0.04]}>
          <boxGeometry args={[1.5, 0.16, 0.02]} />
          <Mat color={ACCENT} />
        </mesh>
        {[0.45, 0.15, -0.15, -0.45].map((y, i) => (
          <mesh key={y} position={[-0.15 + (i % 2) * 0.1, y, 0.04]}>
            <boxGeometry args={[1.2 - i * 0.12, 0.08, 0.02]} />
            <Mat color={GREY} />
          </mesh>
        ))}
      </Selectable>
    </group>
  );
}

type SceneProps = Pick<CanvasProps, "step" | "wobble" | "reduced" | "onSelect">;

function VoiceScene({ step, wobble, reduced, onSelect }: SceneProps) {
  return (
    <group>
      <Head step={step} reduced={reduced} onSelect={onSelect} />
      <Waves step={step} reduced={reduced} onSelect={onSelect} />
      <Microphone step={step} onSelect={onSelect} />
      <WaveToBars step={step} wobble={wobble} reduced={reduced} onSelect={onSelect} />
      <Flow from={[1.6, 1.0, 0]} to={[3.8, 0.6, 0]} active={step === 4} reduced={reduced} />
      <AiNode position={[3.8, 0.6, 0]} active={step === 4} reduced={reduced} onSelect={onSelect} busy={step === 4} />
      <Flow from={[3.8, 0.6, 0]} to={[6.1, 0.8, 0]} active={step === 5} reduced={reduced} color={INK} count={4} />
      <ResultCard step={step} reduced={reduced} onSelect={onSelect} />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Medicine pipeline                                                  */
/* ------------------------------------------------------------------ */

function Pill({ id, position, colors, active, onSelect }: { id: string; position: [number, number, number]; colors: [string, string]; active: boolean; onSelect: (id: string) => void }) {
  return (
    <group position={position}>
      <Selectable id={id} active={active} onSelect={onSelect}>
        <group rotation={[0, 0, Math.PI / 2.4]}>
          <mesh position={[0, 0.3, 0]}>
            <capsuleGeometry args={[0.32, 0.3, 8, 20]} />
            <Mat color={colors[0]} />
          </mesh>
          <mesh position={[0, -0.3, 0]}>
            <capsuleGeometry args={[0.32, 0.3, 8, 20]} />
            <Mat color={colors[1]} />
          </mesh>
        </group>
      </Selectable>
    </group>
  );
}

function Database({ active, reduced, onSelect }: { active: boolean; reduced: boolean; onSelect: (id: string) => void }) {
  const ring = useRef<Mesh>(null);
  useFrame((_, dt) => {
    if (!reduced && active && ring.current) ring.current.rotation.z += dt;
  });
  return (
    <group position={[0, 2.4, 0]}>
      <Selectable id="database" active={active} onSelect={onSelect} label="openFDA database">
        {[0, 0.42, 0.84].map((y) => (
          <mesh key={y} position={[0, y - 0.42, 0]}>
            <cylinderGeometry args={[0.7, 0.7, 0.34, 32]} />
            <Mat color={INK} />
          </mesh>
        ))}
        <mesh ref={ring} position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.95, 0.02, 8, 48, Math.PI * 1.5]} />
          <Mat color={ACCENT} />
        </mesh>
      </Selectable>
    </group>
  );
}

function Docs({ step, reduced, onSelect }: { step: number; reduced: boolean; onSelect: (id: string) => void }) {
  const a = useRef<Group>(null);
  const b = useRef<Group>(null);
  // Step 2: documents travel from the database to the pills. Step 3+: into the AI node.
  const targets = useMemo(() => {
    const db = new Vector3(0, 2.4, 0);
    if (step < 2) return { a: db, b: db };
    if (step === 2) return { a: new Vector3(-2.3, 1.3, 0.3), b: new Vector3(2.3, 1.3, 0.3) };
    return { a: new Vector3(-0.85, 0.2, 0.5), b: new Vector3(0.85, 0.2, 0.5) };
  }, [step]);
  useFrame((_, dt) => {
    const k = reduced ? 1 : Math.min(1, dt * 3);
    a.current?.position.lerp(targets.a, k);
    b.current?.position.lerp(targets.b, k);
  });
  const visible = step >= 2;
  const doc = (
    <>
      <mesh>
        <boxGeometry args={[0.55, 0.72, 0.03]} />
        <Mat color={PAPER} />
      </mesh>
      {[0.2, 0.05, -0.1, -0.25].map((y) => (
        <mesh key={y} position={[0, y, 0.02]}>
          <boxGeometry args={[0.38, 0.04, 0.01]} />
          <Mat color={GREY} />
        </mesh>
      ))}
    </>
  );
  return (
    <group visible={visible}>
      <Selectable id="docs" active={step === 2 || step === 3} onSelect={onSelect} label="Label documents">
        <group ref={a} position={[0, 2.4, 0]}>
          {doc}
        </group>
        <group ref={b} position={[0, 2.4, 0]}>
          {doc}
        </group>
      </Selectable>
    </group>
  );
}

function ResultLink({ step, reduced, onSelect }: { step: number; reduced: boolean; onSelect: (id: string) => void }) {
  const ref = useRef<Mesh>(null);
  const shown = step >= 4;
  useFrame(({ clock }, dt) => {
    if (!ref.current) return;
    const goal = shown ? 1 : 0.001;
    ref.current.scale.x = reduced ? goal : ref.current.scale.x + (goal - ref.current.scale.x) * Math.min(1, dt * 4);
    const m = ref.current.material as MeshStandardMaterial;
    m.emissiveIntensity = shown && !reduced ? 0.35 + 0.25 * Math.sin(clock.getElapsedTime() * 3) : 0.3;
  });
  return (
    <group position={[0, -1.15, 0]}>
      <Selectable id="link" active={shown} onSelect={onSelect} label="Result link">
        <mesh ref={ref} rotation={[0, 0, Math.PI / 2]} scale={[0.001, 1, 1]}>
          <cylinderGeometry args={[0.06, 0.06, 6.4, 16]} />
          <meshStandardMaterial color={ACCENT} emissive={ACCENT} emissiveIntensity={0.3} />
        </mesh>
      </Selectable>
    </group>
  );
}

function MedicineScene({ step, reduced, onSelect }: SceneProps) {
  return (
    <group>
      <Pill id="pillA" position={[-3.4, -0.6, 0]} colors={[ACCENT, PAPER]} active={step === 0 || step === 1 || step === 4} onSelect={onSelect} />
      <Pill id="pillB" position={[3.4, -0.6, 0]} colors={["#F5B94A", PAPER]} active={step === 0 || step === 1 || step === 4} onSelect={onSelect} />
      <Database active={step === 2} reduced={reduced} onSelect={onSelect} />
      <Docs step={step} reduced={reduced} onSelect={onSelect} />
      <AiNode position={[0, 0.2, 0]} active={step === 3} reduced={reduced} onSelect={onSelect} busy={step === 3} />
      <ResultLink step={step} reduced={reduced} onSelect={onSelect} />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Overview: input -> on-device analysis -> Gemini -> report          */
/* ------------------------------------------------------------------ */

function Phone({ active, reduced, onSelect }: { active: boolean; reduced: boolean; onSelect: (id: string) => void }) {
  const ref = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (!reduced && ref.current) ref.current.rotation.y = Math.sin(clock.getElapsedTime() * 0.8) * 0.25;
  });
  return (
    <group position={[-4.5, 0.4, 0]} ref={ref}>
      <Selectable id="input" active={active} onSelect={onSelect}>
        <mesh>
          <boxGeometry args={[1.1, 2, 0.12]} />
          <Mat color={INK} />
        </mesh>
        <mesh position={[0, 0.05, 0.07]}>
          <boxGeometry args={[0.95, 1.65, 0.01]} />
          <Mat color={PAPER} />
        </mesh>
        <mesh position={[-0.2, 0.35, 0.1]} rotation={[0, 0, Math.PI / 2.6]}>
          <capsuleGeometry args={[0.1, 0.2, 6, 12]} />
          <Mat color={ACCENT} />
        </mesh>
        <mesh position={[0.22, -0.25, 0.1]}>
          <capsuleGeometry args={[0.08, 0.18, 6, 12]} />
          <Mat color={INK} />
        </mesh>
      </Selectable>
    </group>
  );
}

function Chip({ active, reduced, onSelect }: { active: boolean; reduced: boolean; onSelect: (id: string) => void }) {
  const bars = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (reduced) return;
    const t = clock.getElapsedTime();
    bars.current?.children.forEach((c, i) => {
      const h = 0.2 + 0.5 * Math.abs(Math.sin(t * 3 + i));
      c.scale.y = h;
      c.position.y = 0.2 + h / 2;
    });
  });
  return (
    <group position={[-1.5, 0, 0]}>
      <Selectable id="device" active={active} onSelect={onSelect}>
        <mesh>
          <boxGeometry args={[1.5, 0.3, 1.5]} />
          <Mat color={INK} />
        </mesh>
        <group ref={bars} position={[-0.45, 0, 0]}>
          {[0, 1, 2, 3].map((i) => (
            <mesh key={i} position={[i * 0.3, 0.45, 0]}>
              <boxGeometry args={[0.16, 1, 0.16]} />
              <Mat color={i % 2 ? SOFT : ACCENT} />
            </mesh>
          ))}
        </group>
      </Selectable>
    </group>
  );
}

function OverviewScene({ step, reduced, onSelect }: SceneProps) {
  return (
    <group>
      <Phone active={step === 0} reduced={reduced} onSelect={onSelect} />
      <Flow from={[-3.8, 0.6, 0]} to={[-1.5, 0.6, 0]} active={step === 0 || step === 1} reduced={reduced} />
      <Chip active={step === 1} reduced={reduced} onSelect={onSelect} />
      <Flow from={[-0.8, 0.6, 0]} to={[1.5, 0.6, 0]} active={step === 1 || step === 2} reduced={reduced} color={INK} count={4} />
      <AiNode position={[1.5, 0.6, 0]} active={step === 2} reduced={reduced} onSelect={onSelect} busy={step === 2} />
      <Flow from={[2.2, 0.6, 0]} to={[4.5, 0.6, 0]} active={step === 2 || step === 3} reduced={reduced} />
      <group position={[4.5, 0.6, 0]}>
        <Selectable id="report" active={step === 3} onSelect={onSelect}>
          <mesh>
            <boxGeometry args={[1.5, 1.9, 0.06]} />
            <Mat color={PAPER} />
          </mesh>
          <mesh position={[0, 0.65, 0.04]}>
            <boxGeometry args={[1.1, 0.14, 0.02]} />
            <Mat color={ACCENT} />
          </mesh>
          {[0.3, 0.05, -0.2, -0.45].map((y, i) => (
            <mesh key={y} position={[-0.1 + (i % 2) * 0.08, y, 0.04]}>
              <boxGeometry args={[1 - i * 0.1, 0.07, 0.02]} />
              <Mat color={GREY} />
            </mesh>
          ))}
        </Selectable>
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------ */

export default function HowItWorksCanvas(props: CanvasProps) {
  const { pipeline, step, resetToken, reduced, dark, labels, labelEls, visible } = props;
  const [dpr, setDpr] = useState(1.5);
  return (
    <Canvas
      dpr={dpr}
      camera={{ position: [0, 1.5, 9], fov: 45 }}
      frameloop={!visible ? "never" : reduced ? "demand" : "always"}
      gl={{ antialias: true, alpha: true, powerPreference: "default" }}
      onPointerMissed={() => (document.body.style.cursor = "")}
    >
      <PerformanceMonitor onDecline={() => setDpr(1)} onIncline={() => setDpr(1.75)} />
      <AdaptiveDpr pixelated={false} />
      <ambientLight intensity={dark ? 0.35 : 0.45} />
      <directionalLight position={[4, 6, 5]} intensity={dark ? 1.1 : 1.4} />
      {/* Studio lighting generated in code: soft boxes reflected in the clear-coat (no image files). */}
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={dark ? 1.4 : 2.2} position={[0, 5, -6]} scale={[10, 3, 1]} color="#ffffff" />
        <Lightformer form="rect" intensity={1.2} position={[-6, 1, 2]} rotation-y={Math.PI / 2} scale={[6, 2, 1]} color="#8fa0ff" />
        <Lightformer form="rect" intensity={1} position={[6, 1, 2]} rotation-y={-Math.PI / 2} scale={[6, 2, 1]} color="#7fe0d6" />
        <Lightformer form="ring" intensity={0.8} position={[0, 3, 6]} scale={3} color="#f5b94a" />
      </Environment>
      <ContactShadows position={[0, -1.9, 0]} opacity={dark ? 0.5 : 0.32} scale={18} blur={2.6} far={5} resolution={512} frames={reduced ? 1 : Infinity} color={dark ? "#000000" : "#1a2050"} />
      {pipeline === "voice" ? <VoiceScene {...props} /> : pipeline === "medicine" ? <MedicineScene {...props} /> : <OverviewScene {...props} />}
      <OrbitControls makeDefault enablePan={false} minDistance={3} maxDistance={16} maxPolarAngle={Math.PI / 1.9} />
      <CameraRig pipeline={pipeline} step={step} resetToken={resetToken} reduced={reduced} />
      <LabelProjector labels={labels} labelEls={labelEls} />
    </Canvas>
  );
}
