"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n/I18nProvider";

/**
 * The hero heart: "Realistic Human Heart" by neshallads, shown through
 * Sketchfab's embed player (the model stays on Sketchfab; the credit is
 * required and stays visible).
 *
 * Performance: the player is a full WebGL engine, so it is
 *  - mounted only once the page has loaded and the browser is idle,
 *  - never transformed per scroll frame (no scale/translate on the iframe),
 *  - hidden with display:none when the hero is off screen, which stops its
 *    rendering without reloading it,
 *  - non-interactive (pointer-events: none), so it never captures scroll,
 *  - asked for smaller textures.
 */
export const SKETCHFAB_MODEL = "3f8072336ce94d18b3d0d055a1ece089";
const PARAMS = new URLSearchParams({
  autostart: "1",
  preload: "1",
  transparent: "1",
  autospin: "0.2",
  camera: "0",
  scrollwheel: "0",
  dnt: "1",
  max_texture_size: "1024",
  ui_theme: "dark",
  ui_controls: "0",
  ui_infos: "0",
  ui_inspector: "0",
  ui_stop: "0",
  ui_ar: "0",
  ui_help: "0",
  ui_settings: "0",
  ui_vr: "0",
  ui_fullscreen: "0",
  ui_annotations: "0",
  ui_hint: "0",
});
const SRC = `https://sketchfab.com/models/${SKETCHFAB_MODEL}/embed?${PARAMS}`;

/** Resolve once the page has loaded and the main thread is idle. */
function whenIdle(cb: () => void) {
  let cancelled = false;
  let idleId: number | undefined;
  const run = () => {
    if (cancelled) return;
    if ("requestIdleCallback" in window)
      idleId = window.requestIdleCallback(() => !cancelled && cb(), {
        timeout: 2500,
      });
    else setTimeout(() => !cancelled && cb(), 600);
  };
  if (document.readyState === "complete") run();
  else window.addEventListener("load", run, { once: true });
  return () => {
    cancelled = true;
    if (idleId !== undefined && "cancelIdleCallback" in window)
      window.cancelIdleCallback(idleId);
    window.removeEventListener("load", run);
  };
}

export function SketchfabHeart({ visible }: { visible: boolean }) {
  const [mount, setMount] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => whenIdle(() => setMount(true)), []);
  return (
    <div
      className="absolute inset-x-0 top-[2%] h-[58%] sm:inset-y-[4%] sm:start-auto sm:end-[1%] sm:top-[4%] sm:h-auto sm:w-[58%]"
      style={{ display: visible ? "block" : "none", contain: "strict" }}
      aria-hidden="true"
    >
      {mount && (
        <iframe
          title="Realistic Human Heart"
          src={SRC}
          onLoad={() => setReady(true)}
          className="pointer-events-none h-full w-full border-0 transition-opacity duration-700"
          style={{ opacity: ready ? 1 : 0 }}
          allow="autoplay; fullscreen; xr-spatial-tracking"
          tabIndex={-1}
        />
      )}
    </div>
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
