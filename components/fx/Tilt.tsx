"use client";

import { motion, useMotionTemplate, useMotionValue, useSpring, useTransform } from "motion/react";
import { useRef, useSyncExternalStore } from "react";
import { useReducedMotion } from "../ui/hooks";

const subscribe = (cb: () => void) => {
  const mq = window.matchMedia("(pointer: fine)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};
/** Only devices with a precise pointer get pointer-driven tilt (phones keep their scroll smooth). */
function useFinePointer() {
  return useSyncExternalStore(subscribe, () => window.matchMedia("(pointer: fine)").matches, () => false);
}

/**
 * A surface that tilts in 3D toward the pointer, with a soft moving glare.
 * Children can float above it with the `.depth-1` / `.depth-2` / `.depth-3` classes.
 */
export function Tilt({ children, className = "", max = 9, glare = true, style }: { children: React.ReactNode; className?: string; max?: number; glare?: boolean; style?: React.CSSProperties }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const fine = useFinePointer();
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const sx = useSpring(px, { stiffness: 220, damping: 22, mass: 0.6 });
  const sy = useSpring(py, { stiffness: 220, damping: 22, mass: 0.6 });
  const rotateY = useTransform(sx, [0, 1], [-max, max]);
  const rotateX = useTransform(sy, [0, 1], [max, -max]);
  const gx = useTransform(sx, (v) => `${v * 100}%`);
  const gy = useTransform(sy, (v) => `${v * 100}%`);
  const glareBg = useMotionTemplate`radial-gradient(420px circle at ${gx} ${gy}, rgb(255 255 255 / 0.28), transparent 45%)`;
  const active = fine && !reduced;

  return (
    <motion.div
      ref={ref}
      className={`relative [transform-style:preserve-3d] ${className}`}
      style={{ ...style, rotateX: active ? rotateX : 0, rotateY: active ? rotateY : 0, transformPerspective: 1100 }}
      onPointerMove={(e) => {
        if (!active || !ref.current) return;
        const r = ref.current.getBoundingClientRect();
        px.set((e.clientX - r.left) / r.width);
        py.set((e.clientY - r.top) / r.height);
      }}
      onPointerLeave={() => {
        px.set(0.5);
        py.set(0.5);
      }}
      whileHover={active ? { scale: 1.015 } : undefined}
      transition={{ type: "spring", stiffness: 260, damping: 24 }}
    >
      {children}
      {glare && active && <motion.span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-[inherit] mix-blend-soft-light" style={{ background: glareBg }} />}
    </motion.div>
  );
}

/** Sections rise and un-tilt into place as they scroll into view. */
export function Reveal({ children, className = "", delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 46, rotateX: 14, scale: 0.97 }}
      whileInView={{ opacity: 1, y: 0, rotateX: 0, scale: 1 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ type: "spring", stiffness: 120, damping: 20, delay }}
      style={{ transformPerspective: 1400, transformOrigin: "50% 0%" }}
    >
      {children}
    </motion.div>
  );
}
