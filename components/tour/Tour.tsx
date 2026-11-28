"use client";

import { motion } from "motion/react";
import { useCallback, useEffect, useLayoutEffect, useState, useSyncExternalStore } from "react";
import type { MessageKey } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { updateSettings } from "@/lib/store/ops";
import { update, useData } from "@/lib/store/store";

/**
 * First-visit guided tour. Each step highlights an element marked with
 * data-tour="…" (the first visible one, so it works on desktop and mobile).
 * Replay it from Settings at any time.
 */
const STEPS: { target: string | null; title: MessageKey; body: MessageKey }[] = [
  { target: null, title: "tour.welcome.title", body: "tour.welcome.body" },
  { target: "lang", title: "tour.lang.title", body: "tour.lang.body" },
  { target: "profile", title: "tour.profile.title", body: "tour.profile.body" },
  { target: "assistant", title: "tour.agent.title", body: "tour.agent.body" },
  { target: "medicines", title: "tour.med.title", body: "tour.med.body" },
  { target: "voice", title: "tour.voice.title", body: "tour.voice.body" },
  { target: "settings", title: "tour.settings.title", body: "tour.settings.body" },
];

const REPLAY_EVENT = "medivox:tour";
export function replayTour() {
  window.dispatchEvent(new Event(REPLAY_EVENT));
}

function findTarget(name: string | null): HTMLElement | null {
  if (!name) return null;
  const all = Array.from(document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`));
  return all.find((el) => el.offsetParent !== null && el.getBoundingClientRect().width > 0) ?? null;
}

// Tests and automated audits can opt out with ?notour.
const noTourParam = () => {
  if (typeof window === "undefined") return true;
  try {
    if (new URLSearchParams(window.location.search).has("notour")) sessionStorage.setItem("medivox.notour", "1");
    return sessionStorage.getItem("medivox.notour") === "1";
  } catch {
    return new URLSearchParams(window.location.search).has("notour");
  }
};
const noop = () => () => {};

export function Tour() {
  const { t } = useI18n();
  const { settings } = useData();
  const skipByParam = useSyncExternalStore(noop, noTourParam, () => true);
  const [replaying, setReplaying] = useState(false);
  const [step, setStep] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const open = replaying || (!settings.tourDone && !skipByParam);

  useEffect(() => {
    const onReplay = () => {
      setStep(0);
      setReplaying(true);
    };
    window.addEventListener(REPLAY_EVENT, onReplay);
    return () => window.removeEventListener(REPLAY_EVENT, onReplay);
  }, []);

  const current = STEPS[step]!;

  useLayoutEffect(() => {
    if (!open) return;
    const measure = () => {
      const el = findTarget(current.target);
      el?.scrollIntoView({ block: "nearest" });
      setRect(el ? el.getBoundingClientRect() : null);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [open, current.target]);

  const finish = useCallback(() => {
    setReplaying(false);
    update((d) => updateSettings(d, { tourDone: true }));
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, finish]);

  if (!open) return null;

  const last = step === STEPS.length - 1;
  const pad = 6;
  // Place the card below the target if there is room, otherwise above; centred when there is no target.
  const vw = typeof window !== "undefined" ? window.innerWidth : 1024;
  const vh = typeof window !== "undefined" ? window.innerHeight : 768;
  const cardW = Math.min(340, vw - 32);
  let cardStyle: React.CSSProperties = { left: (vw - cardW) / 2, top: vh / 2 - 120, width: cardW };
  if (rect) {
    const below = rect.bottom + 12 + 200 < vh;
    const left = Math.min(Math.max(16, rect.left + rect.width / 2 - cardW / 2), vw - cardW - 16);
    cardStyle = below ? { left, top: rect.bottom + 12, width: cardW } : { left, bottom: vh - rect.top + 12, width: cardW };
  }

  return (
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-labelledby="tour-title" aria-describedby="tour-body" data-testid="tour">
      {/* Dim everything except the highlighted element. */}
      {rect ? (
        <div
          className="pointer-events-none absolute rounded-2xl ring-2 ring-accent transition-all duration-200"
          style={{ left: rect.left - pad, top: rect.top - pad, width: rect.width + pad * 2, height: rect.height + pad * 2, boxShadow: "0 0 0 9999px rgb(0 0 0 / 0.45)" }}
        />
      ) : (
        <div className="absolute inset-0 bg-black/45" />
      )}
      {/* No exit animation: the old card leaves at once, so only one set of buttons ever exists. */}
      <motion.div
          key={step}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 420, damping: 34 }}
          className="absolute rounded-2xl border border-border bg-card p-5 shadow-xl"
          style={cardStyle}
        >
          <p className="text-xs font-medium text-accent-ink">{t("tour.step", { n: step + 1, total: STEPS.length })}</p>
          <h2 id="tour-title" className="mt-1 font-serif text-lg font-semibold">
            {t(current.title)}
          </h2>
          <p id="tour-body" className="mt-1 text-sm leading-relaxed text-text/90">
            {t(current.body)}
          </p>
          <div className="mt-4 flex items-center gap-2">
            <button type="button" onClick={finish} className="min-h-11 rounded-xl px-2 text-sm text-muted hover:text-text">
              {t("tour.skip")}
            </button>
            <span className="flex-1" />
            {step > 0 && (
              <button type="button" onClick={() => setStep((n) => Math.max(0, n - 1))} className="min-h-11 rounded-xl border border-border px-3 text-sm hover:border-accent">
                {t("common.back")}
              </button>
            )}
            <button
              type="button"
              autoFocus
              onClick={() => (last ? finish() : setStep((n) => Math.min(n + 1, STEPS.length - 1)))}
              className="min-h-11 rounded-xl bg-accent px-4 text-sm font-medium text-on-accent hover:bg-accent-hover"
              data-testid="tour-next"
            >
              {last ? t("tour.finish") : t("common.next")}
            </button>
          </div>
        </motion.div>
    </div>
  );
}
