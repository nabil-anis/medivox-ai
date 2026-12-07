"use client";

import { motion, useTransform, type MotionValue } from "motion/react";
import { useI18n } from "@/lib/i18n/I18nProvider";

/**
 * The hero heart: "Realistic Human Heart" by neshallads, shown through
 * Sketchfab's own embed player (the model stays on Sketchfab; the credit is
 * required and stays visible). The player is non-interactive here
 * (pointer-events: none) so it can never capture the page's scroll or wheel;
 * it spins on its own, and the scroll story scales and drifts it.
 */
export const SKETCHFAB_MODEL = "3f8072336ce94d18b3d0d055a1ece089";
const PARAMS = new URLSearchParams({
  autostart: "1",
  preload: "1",
  transparent: "1",
  autospin: "0.25",
  camera: "0",
  scrollwheel: "0",
  dnt: "1",
  ui_theme: "dark",
  ui_controls: "0",
  ui_infos: "0",
  ui_inspector: "0",
  ui_stop: "0",
  ui_watermark: "0",
  ui_watermark_link: "0",
  ui_ar: "0",
  ui_help: "0",
  ui_settings: "0",
  ui_vr: "0",
  ui_fullscreen: "0",
  ui_annotations: "0",
  ui_hint: "0",
  ui_loading: "0",
});
const SRC = `https://sketchfab.com/models/${SKETCHFAB_MODEL}/embed?${PARAMS}`;

export function SketchfabHeart({
  progress,
}: {
  progress: MotionValue<number>;
}) {
  const scale = useTransform(progress, [0, 0.5, 1], [1, 1.06, 1.14]);
  const y = useTransform(progress, [0, 1], ["0%", "-4%"]);
  return (
    <motion.div
      className="absolute inset-x-0 top-[2%] h-[58%] sm:inset-y-[4%] sm:start-auto sm:end-[1%] sm:top-[4%] sm:h-auto sm:w-[58%]"
      style={{ scale, y }}
      aria-hidden="true"
    >
      <iframe
        title="Realistic Human Heart"
        src={SRC}
        className="pointer-events-none h-full w-full border-0"
        allow="autoplay; fullscreen; xr-spatial-tracking"
        loading="eager"
        tabIndex={-1}
      />
    </motion.div>
  );
}

export function SketchfabCredit() {
  const { t } = useI18n();
  return (
    <p className="absolute bottom-3 end-4 z-20 text-[0.68rem] text-white/45">
      {t("hero.heartCredit")}{" "}
      <a
        href={`https://sketchfab.com/3d-models/realistic-human-heart-${SKETCHFAB_MODEL}`}
        target="_blank"
        rel="noopener noreferrer nofollow"
        className="underline decoration-white/30 underline-offset-2 hover:text-white/80"
      >
        Realistic Human Heart
      </a>{" "}
      · neshallads · Sketchfab
    </p>
  );
}
