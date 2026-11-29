"use client";

import { motion, useMotionValue, useScroll, useSpring, useTransform } from "motion/react";
import { useEffect } from "react";
import { useReducedMotion } from "../ui/hooks";

type Pill = { x: number; y: number; z: number; rot: number; size: number; a: string; b: string; delay: number };

/** Capsules floating at different depths; colours match the four tools. */
const PILLS: Pill[] = [
  { x: 52, y: 44, z: 140, rot: -32, size: 1.25, a: "#6d28d9", b: "#f4efff", delay: 0 },
  { x: 18, y: 26, z: -60, rot: 24, size: 0.85, a: "#c81e1e", b: "#fff5f2", delay: -1.4 },
  { x: 80, y: 18, z: 20, rot: 58, size: 0.75, a: "#1d4ed8", b: "#f1f5ff", delay: -2.6 },
  { x: 84, y: 70, z: 90, rot: -12, size: 0.95, a: "#c2410c", b: "#fff4ea", delay: -0.8 },
  { x: 24, y: 76, z: 60, rot: 72, size: 0.7, a: "#2f6b4f", b: "#f3efe3", delay: -3.2 },
  { x: 60, y: 86, z: -120, rot: -60, size: 0.6, a: "#be185d", b: "#fff1f6", delay: -1.9 },
];

function Capsule({ p }: { p: Pill }) {
  const w = 56 * p.size;
  const h = 132 * p.size;
  return (
    <div className="absolute" style={{ left: `${p.x}%`, top: `${p.y}%`, transform: `translate(-50%, -50%) translateZ(${p.z}px) rotate(${p.rot}deg)`, transformStyle: "preserve-3d" }}>
      <div className="pill3d-float" style={{ animationDelay: `${p.delay}s`, width: w, height: h }}>
        <div className="pill3d-half pill3d-top" style={{ background: `radial-gradient(120% 70% at 30% 20%, rgb(255 255 255 / 0.55), transparent 45%), linear-gradient(90deg, color-mix(in srgb, ${p.a} 70%, #000) 0%, ${p.a} 45%, color-mix(in srgb, ${p.a} 80%, #fff) 70%, color-mix(in srgb, ${p.a} 65%, #000) 100%)` }} />
        <div className="pill3d-half pill3d-bottom" style={{ background: `radial-gradient(120% 70% at 30% 30%, rgb(255 255 255 / 0.95), transparent 45%), linear-gradient(90deg, color-mix(in srgb, ${p.b} 80%, #8a8170) 0%, ${p.b} 45%, #ffffff 70%, color-mix(in srgb, ${p.b} 70%, #8a8170) 100%)` }} />
      </div>
    </div>
  );
}

/** The home hero scene: tilts with the pointer and drifts with scrolling. */
export function Hero3D({ className = "" }: { className?: string }) {
  const reduced = useReducedMotion();
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rx = useSpring(useTransform(my, [-1, 1], [12, -12]), { stiffness: 80, damping: 18 });
  const ry = useSpring(useTransform(mx, [-1, 1], [-18, 18]), { stiffness: 80, damping: 18 });
  const { scrollY } = useScroll();
  const drift = useTransform(scrollY, [0, 600], [0, -120]);
  const spin = useTransform(scrollY, [0, 600], [0, 25]);

  useEffect(() => {
    if (reduced) return;
    const onMove = (e: PointerEvent) => {
      mx.set((e.clientX / window.innerWidth) * 2 - 1);
      my.set((e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [mx, my, reduced]);

  return (
    <div className={`relative [perspective:1200px] ${className}`} aria-hidden="true">
      <motion.div className="absolute inset-0 [transform-style:preserve-3d]" style={{ rotateX: reduced ? 0 : rx, rotateY: reduced ? 0 : ry, y: reduced ? 0 : drift, rotateZ: reduced ? 0 : spin }}>
        {PILLS.map((p, i) => (
          <Capsule key={i} p={p} />
        ))}
      </motion.div>
    </div>
  );
}
