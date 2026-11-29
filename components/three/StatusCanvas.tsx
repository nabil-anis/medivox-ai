"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group, Mesh } from "three";
import type { StatusStageName } from "./StatusStage";

const ACCENT = "#3B54E6";
const SOFT = "#9FD9D4";
const INK = "#5B6280";

function VocalFolds({ reduced }: { reduced: boolean }) {
  const left = useRef<Mesh>(null);
  const right = useRef<Mesh>(null);
  const rings = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (reduced) return;
    const t = clock.getElapsedTime();
    const open = 0.12 + 0.1 * Math.abs(Math.sin(t * 18));
    if (left.current) left.current.position.x = -open - 0.25;
    if (right.current) right.current.position.x = open + 0.25;
    rings.current?.children.forEach((c, i) => {
      const p = (t * 0.6 + i / 3) % 1;
      c.scale.setScalar(0.4 + p * 1.6);
      ((c as Mesh).material as { opacity: number }).opacity = 0.6 * (1 - p);
    });
  });
  return (
    <group>
      <mesh ref={left} position={[-0.4, 0, 0]}>
        <boxGeometry args={[0.45, 0.9, 0.3]} />
        <meshStandardMaterial color={ACCENT} />
      </mesh>
      <mesh ref={right} position={[0.4, 0, 0]}>
        <boxGeometry args={[0.45, 0.9, 0.3]} />
        <meshStandardMaterial color={ACCENT} />
      </mesh>
      <group ref={rings} position={[0, 0, 0]}>
        {[0, 1, 2].map((i) => (
          <mesh key={i} rotation={[0, 0, 0]}>
            <torusGeometry args={[1, 0.025, 8, 48]} />
            <meshBasicMaterial color={SOFT} transparent opacity={0.4} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function Bars({ reduced }: { reduced: boolean }) {
  const group = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (reduced) return;
    const t = clock.getElapsedTime();
    group.current?.children.forEach((c, i) => {
      const h = 0.25 + 0.9 * Math.abs(Math.sin(t * 3 + i * 0.7)) * (1 - i / 14);
      c.scale.y = h;
      c.position.y = h / 2 - 0.6;
    });
  });
  return (
    <group ref={group} position={[-1.65, 0, 0]}>
      {Array.from({ length: 12 }, (_, i) => (
        <mesh key={i} position={[i * 0.3, 0, 0]} scale={[1, 0.6, 1]}>
          <boxGeometry args={[0.2, 1, 0.2]} />
          <meshStandardMaterial color={i % 3 === 0 ? ACCENT : INK} />
        </mesh>
      ))}
    </group>
  );
}

function AiNode({ reduced }: { reduced: boolean }) {
  const node = useRef<Mesh>(null);
  const orbit = useRef<Group>(null);
  useFrame((_, dt) => {
    if (reduced) return;
    if (node.current) {
      node.current.rotation.y += dt * 0.8;
      node.current.rotation.x += dt * 0.3;
    }
    if (orbit.current) orbit.current.rotation.z += dt * 1.4;
  });
  return (
    <group>
      <mesh ref={node}>
        <icosahedronGeometry args={[0.65, 0]} />
        <meshStandardMaterial color={ACCENT} flatShading />
      </mesh>
      <group ref={orbit}>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} position={[Math.cos((i * Math.PI) / 2) * 1.2, Math.sin((i * Math.PI) / 2) * 1.2, 0]}>
            <sphereGeometry args={[0.08, 12, 12]} />
            <meshStandardMaterial color={INK} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function Pill({ position, color }: { position: [number, number, number]; color: string }) {
  return (
    <group position={position} rotation={[0, 0, Math.PI / 2.6]}>
      <mesh position={[0, 0.22, 0]}>
        <capsuleGeometry args={[0.22, 0.44, 8, 16]} />
        <meshStandardMaterial color={color} />
      </mesh>
    </group>
  );
}

function Comparing({ reduced, resolving }: { reduced: boolean; resolving: boolean }) {
  const link = useRef<Mesh>(null);
  const group = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (reduced) return;
    const t = clock.getElapsedTime();
    if (link.current) link.current.scale.x = 0.2 + 0.8 * ((Math.sin(t * 2) + 1) / 2);
    if (group.current && resolving) group.current.rotation.y = Math.sin(t) * 0.4;
  });
  return (
    <group ref={group}>
      <Pill position={[-1.4, 0, 0]} color={ACCENT} />
      <Pill position={[1.4, 0, 0]} color={SOFT} />
      {resolving ? (
        <mesh position={[0, 0, 0]}>
          <torusKnotGeometry args={[0.35, 0.09, 64, 8]} />
          <meshStandardMaterial color={INK} />
        </mesh>
      ) : (
        <>
          <mesh ref={link} position={[0, 0.1, 0]}>
            <boxGeometry args={[1.8, 0.06, 0.06]} />
            <meshStandardMaterial color={ACCENT} emissive={ACCENT} emissiveIntensity={0.4} />
          </mesh>
          <mesh position={[0, 0.9, 0]}>
            <cylinderGeometry args={[0.35, 0.35, 0.5, 24]} />
            <meshStandardMaterial color={INK} />
          </mesh>
        </>
      )}
    </group>
  );
}

export default function StatusCanvas({ stage, reduced }: { stage: StatusStageName; reduced: boolean }) {
  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [0, 0, 4], fov: 45 }}
      frameloop={reduced ? "demand" : "always"}
      gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
    >
      <ambientLight intensity={0.8} />
      <directionalLight position={[2, 3, 4]} intensity={1.2} />
      {stage === "recording" && <VocalFolds reduced={reduced} />}
      {stage === "analyzing" && <Bars reduced={reduced} />}
      {stage === "explaining" && <AiNode reduced={reduced} />}
      {stage === "resolving" && <Comparing reduced={reduced} resolving />}
      {stage === "comparing" && <Comparing reduced={reduced} resolving={false} />}
    </Canvas>
  );
}
