"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useToast } from "../ui/Toast";

const KONAMI = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];
const COLORS = [
  ["#7c3aed", "#f5f3ff"],
  ["#ef4444", "#fff1f2"],
  ["#2563eb", "#eff6ff"],
  ["#f97316", "#fff7ed"],
  ["#ec4899", "#fdf2f8"],
  ["#06b6d4", "#ecfeff"],
];

/** Event other components can fire (e.g. the logo after five quick taps). */
export const EGG_EVENT = "medivox:egg";
export function fireEgg(kind: "rain" | "logo") {
  window.dispatchEvent(new CustomEvent(EGG_EVENT, { detail: kind }));
}

/**
 * Hidden surprises:
 * - the Konami code, or typing "medivox", makes it rain capsules;
 * - typing "chai" brings a chai break with a real tip;
 * - tapping the logo five times reveals Noor's secret.
 */
export function EasterEggs() {
  const { t } = useI18n();
  const toast = useToast();
  const [rain, setRain] = useState(0);
  const [chai, setChai] = useState(false);

  useEffect(() => {
    let keys: string[] = [];
    let typed = "";
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
      keys = [...keys, e.key].slice(-KONAMI.length);
      typed = (typed + (e.key.length === 1 ? e.key.toLowerCase() : "")).slice(-12);
      if (keys.join() === KONAMI.join() || typed.endsWith("medivox")) {
        setRain((r) => r + 1);
        toast.show(t("egg.rain"));
        typed = "";
      } else if (typed.endsWith("chai")) {
        setChai(true);
        toast.show(t("egg.chai"));
        setTimeout(() => setChai(false), 3800);
        typed = "";
      }
    };
    const onEgg = (e: Event) => {
      const kind = (e as CustomEvent).detail;
      if (kind === "rain") setRain((r) => r + 1);
      if (kind === "logo") {
        setRain((r) => r + 1);
        toast.show(t("egg.logo"));
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener(EGG_EVENT, onEgg);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(EGG_EVENT, onEgg);
    };
  }, [t, toast]);

  return (
    <>
      <AnimatePresence>{rain > 0 && <PillRain key={rain} onDone={() => setRain(0)} />}</AnimatePresence>
      <AnimatePresence>
        {chai && (
          <motion.div
            className="pointer-events-none fixed bottom-24 start-1/2 z-[90] -translate-x-1/2 text-7xl rtl:translate-x-1/2"
            initial={{ y: 80, opacity: 0, rotate: -20, scale: 0.6 }}
            animate={{ y: 0, opacity: 1, rotate: 0, scale: 1 }}
            exit={{ y: -60, opacity: 0, scale: 0.8 }}
            transition={{ type: "spring", stiffness: 180, damping: 14 }}
            aria-hidden="true"
          >
            <span className="chai-steam relative inline-block">☕</span>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function PillRain({ onDone }: { onDone: () => void }) {
  const [pills] = useState(() =>
    Array.from({ length: 46 }, (_, i) => ({
      left: Math.random() * 100,
      delay: Math.random() * 0.9,
      dur: 1.6 + Math.random() * 1.4,
      rot: (Math.random() - 0.5) * 720,
      size: 0.6 + Math.random() * 0.9,
      c: COLORS[i % COLORS.length]!,
    })),
  );
  useEffect(() => {
    const id = setTimeout(onDone, 3600);
    return () => clearTimeout(id);
  }, [onDone]);
  return (
    <motion.div className="pointer-events-none fixed inset-0 z-[95] overflow-hidden" aria-hidden="true" exit={{ opacity: 0 }}>
      {pills.map((p, i) => (
        <motion.span
          key={i}
          className="absolute top-0 block rounded-full"
          style={{ left: `${p.left}%`, width: 16 * p.size, height: 40 * p.size, background: `linear-gradient(${p.c[0]} 50%, ${p.c[1]} 50%)`, boxShadow: "inset -3px -3px 6px rgb(0 0 0 / 0.2)" }}
          initial={{ y: -80, rotate: 0 }}
          animate={{ y: "110vh", rotate: p.rot }}
          transition={{ delay: p.delay, duration: p.dur, ease: [0.35, 0, 0.8, 1] }}
        />
      ))}
    </motion.div>
  );
}
