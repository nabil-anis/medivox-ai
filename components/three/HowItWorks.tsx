"use client";

import { AnimatePresence, motion } from "motion/react";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useTheme } from "../ui/ThemeToggle";
import { CloseIcon, NextIcon, PauseIcon, PlayIcon, PrevIcon, ResetIcon } from "../ui/icons";
import { useHydrated, useReducedMotion, useWebGL } from "./hooks";
import { labelsFor, OBJECT_INFO, OBJECTS, STEPS, type Pipeline, type Step } from "./steps";
import { playWobble, wobbleParams } from "./wobbleSound";

const STEP_MS = 6500;

function Loading() {
  const { t } = useI18n();
  return (
    <div className="flex h-full items-center justify-center text-sm text-muted" role="status">
      {t("how.loading")}
    </div>
  );
}

const HowItWorksCanvas = dynamic(() => import("./HowItWorksCanvas"), { ssr: false, loading: () => <Loading /> });

/**
 * Phones, older devices and data-saver mode start with the light (2D) version and a
 * one-tap "Load 3D" button: three.js is heavy on a phone's CPU and battery.
 */
function detectLowPower(): boolean {
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  if (nav.connection?.saveData) return true;
  const cores = nav.hardwareConcurrency ?? 8;
  const memory = nav.deviceMemory ?? 8;
  const phone = window.matchMedia("(pointer: coarse) and (max-width: 767px)").matches;
  return phone || cores <= 2 || memory <= 2;
}
const noop = () => () => {};

export function HowItWorks() {
  const { t, lang } = useI18n();
  const [pipeline, setPipeline] = useState<Pipeline>("overview");
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [wobble, setWobble] = useState(0.4);
  const [selected, setSelected] = useState<string | null>(null);
  const [resetToken, setResetToken] = useState(0);
  const [force3d, setForce3d] = useState(false);
  const [visible, setVisible] = useState(true);
  const hydrated = useHydrated();
  const webgl = useWebGL();
  const reduced = useReducedMotion();
  const lowPower = useSyncExternalStore(noop, detectLowPower, () => false);
  const dark = useTheme() === "dark";
  const canvasBox = useRef<HTMLDivElement>(null);

  const steps = STEPS[pipeline];
  const current: Step = steps[step]!;
  const labels = useMemo(() => labelsFor(pipeline, step, lang), [pipeline, step, lang]);
  const labelEls = useRef(new Map<string, HTMLElement>());
  const show3d = hydrated && webgl && (!lowPower || force3d);

  // Pause rendering when the scene is scrolled out of view.
  useEffect(() => {
    const el = canvasBox.current;
    if (!el || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(([entry]) => setVisible(!!entry?.isIntersecting), { threshold: 0.05 });
    io.observe(el);
    return () => io.disconnect();
  }, [show3d]);

  useEffect(() => {
    if (!playing) return;
    const id = setTimeout(() => {
      if (step < steps.length - 1) setStep(step + 1);
      else setPlaying(false);
    }, STEP_MS);
    return () => clearTimeout(id);
  }, [playing, step, steps.length]);

  const switchPipeline = (p: Pipeline) => {
    setPipeline(p);
    setStep(0);
    setPlaying(false);
    setSelected(null);
  };

  const go = (i: number) => {
    setStep(Math.max(0, Math.min(steps.length - 1, i)));
    setPlaying(false);
  };

  const info = selected ? OBJECT_INFO[selected] : null;
  const { jitter, shimmer } = wobbleParams(wobble);
  const tabs: [Pipeline, string][] = [
    ["overview", t("how.tab.overview")],
    ["voice", t("how.tab.voice")],
    ["medicine", t("how.tab.medicine")],
  ];

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-[1100px] px-4 py-6 sm:px-6">
        <h1 className="font-serif text-3xl font-medium tracking-tight">{t("how.title")}</h1>
        <p className="mt-1 text-muted">{t("how.intro")}</p>

        <div role="tablist" aria-label={t("how.tabs")} className="mt-5 inline-flex max-w-full overflow-x-auto rounded-xl border border-border bg-card p-1">
          {tabs.map(([id, label]) => (
            <button
              key={id}
              role="tab"
              id={`tab-${id}`}
              aria-selected={pipeline === id}
              aria-controls="pipeline-panel"
              onClick={() => switchPipeline(id)}
              className={`relative min-h-11 whitespace-nowrap rounded-lg px-4 text-sm ${pipeline === id ? "font-medium text-on-accent" : "text-muted hover:text-text"}`}
            >
              {pipeline === id && <motion.span layoutId="how-tab" className="absolute inset-0 rounded-lg bg-accent" transition={{ type: "spring", stiffness: 500, damping: 40 }} />}
              <span className="relative">{label}</span>
            </button>
          ))}
        </div>

        <section id="pipeline-panel" role="tabpanel" aria-labelledby={`tab-${pipeline}`} className="mt-4">
          <div className="relative overflow-hidden rounded-2xl border border-border bg-card shadow-soft" ref={canvasBox}>
            {show3d ? (
              <div className="relative h-[48vh] min-h-[300px] w-full" data-testid="three-canvas">
                <HowItWorksCanvas
                  pipeline={pipeline}
                  step={step}
                  wobble={wobble}
                  reduced={reduced}
                  resetToken={resetToken}
                  dark={dark}
                  visible={visible}
                  onSelect={setSelected}
                  labels={labels}
                  labelEls={labelEls}
                />
                {/* Labels live in the normal DOM; the canvas only moves them into place. */}
                <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
                  {labels.map((l) => (
                    <div
                      key={l.id}
                      ref={(el) => {
                        if (el) labelEls.current.set(l.id, el);
                        else labelEls.current.delete(l.id);
                      }}
                      className="absolute left-0 top-0 whitespace-nowrap text-center text-xs leading-tight opacity-0"
                    >
                      {l.tone === "badge" ? (
                        <span className="rounded-full bg-accent px-2.5 py-0.5 font-medium text-on-accent">{l.text}</span>
                      ) : (
                        <>
                          <span className="block font-semibold">{l.text}</span>
                          {l.sub && <span className="latin block text-accent-ink">{l.sub}</span>}
                        </>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <FallbackList steps={steps} current={step} onPick={go} reason={!hydrated ? null : !webgl ? "no-webgl" : "lite"} onLoad3d={() => setForce3d(true)} />
            )}

            <AnimatePresence>
              {info && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="absolute end-3 top-3 max-w-[300px] rounded-xl border border-border bg-card p-3 text-sm shadow-soft"
                  role="dialog"
                  aria-label={info.name[lang]}
                  data-testid="object-info"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-serif font-semibold">{info.name[lang]}</p>
                    <button type="button" onClick={() => setSelected(null)} className="-m-2 flex h-11 w-11 items-center justify-center rounded text-muted hover:text-text" aria-label={t("how.closeInfo")}>
                      <CloseIcon size={15} />
                    </button>
                  </div>
                  <p className="mt-1 leading-snug text-text/90">{info.text[lang]}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="mt-4 rounded-2xl border border-border bg-card px-5 py-4" aria-live="polite" data-testid="step-caption">
            <p className="text-xs font-medium uppercase tracking-wide text-accent-ink">{t("how.stepOf", { n: step + 1, total: steps.length })}</p>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={`${pipeline}-${step}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
                <h2 className="mt-1 font-serif text-xl font-semibold">{current.title[lang]}</h2>
                <p className="mt-1 leading-relaxed">{current.caption[0][lang]}</p>
                <p className="leading-relaxed text-muted">{current.caption[1][lang]}</p>
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => go(step - 1)} disabled={step === 0} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-card hover:border-accent disabled:opacity-40" aria-label={t("how.prev")}>
              <PrevIcon className="rtl:rotate-180" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (!playing && step === steps.length - 1) setStep(0);
                setPlaying(!playing);
              }}
              className="flex min-h-11 items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-medium text-on-accent hover:bg-accent-hover"
              aria-label={playing ? t("how.pause") : t("how.play")}
            >
              {playing ? <PauseIcon size={17} /> : <PlayIcon size={17} className="rtl:rotate-180" />}
              {playing ? t("how.pause") : t("how.play")}
            </button>
            <button type="button" onClick={() => go(step + 1)} disabled={step === steps.length - 1} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-card hover:border-accent disabled:opacity-40" aria-label={t("how.next")}>
              <NextIcon className="rtl:rotate-180" />
            </button>
            <div className="mx-1 flex items-center" role="group" aria-label={t("how.steps")}>
              {steps.map((s, i) => (
                <button
                  key={s.title.en}
                  type="button"
                  onClick={() => go(i)}
                  aria-label={t("how.stepLabel", { n: i + 1, title: s.title[lang] })}
                  aria-current={i === step ? "step" : undefined}
                  className="group flex h-11 w-7 items-center justify-center"
                >
                  <span className={`block h-2.5 rounded-full transition-all ${i === step ? "w-6 bg-accent" : "w-2.5 bg-border group-hover:bg-muted"}`} />
                </button>
              ))}
            </div>
            {show3d && (
              <button type="button" onClick={() => setResetToken((x) => x + 1)} className="ms-auto flex min-h-11 items-center gap-1.5 rounded-xl border border-border bg-card px-3 text-sm hover:border-accent">
                <ResetIcon size={16} /> {t("how.reset")}
              </button>
            )}
          </div>

          <div className="mt-4">
            <p className="mb-1.5 text-sm text-muted">{t("how.explore")}</p>
            <div className="flex flex-wrap gap-1.5">
              {OBJECTS[pipeline].map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSelected(id)}
                  className={`min-h-11 rounded-full border px-3.5 text-sm ${selected === id ? "border-accent bg-accent/15" : "border-border bg-card hover:border-accent"}`}
                >
                  {OBJECT_INFO[id]!.name[lang]}
                </button>
              ))}
            </div>
          </div>

          {pipeline === "voice" && (
            <div className="mt-5 rounded-2xl border border-border bg-card p-5">
              <h3 className="font-serif text-lg font-semibold">{t("how.wobbleTitle")}</h3>
              <p className="mt-1 text-sm text-muted">{t("how.wobbleBody")}</p>
              <div className="mt-3 flex flex-wrap items-center gap-4">
                <label htmlFor="wobble" className="text-sm font-medium">
                  {t("how.wobble")}
                </label>
                <input
                  id="wobble"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={wobble}
                  onChange={(e) => {
                    setWobble(Number(e.target.value));
                    if (step !== 3) setStep(3);
                    setPlaying(false);
                  }}
                  className="h-11 w-56 accent-[var(--accent)]"
                  aria-valuetext={t("how.wobbleValue", { j: (jitter * 100).toFixed(1), s: (shimmer * 100).toFixed(0) })}
                />
                <span className="latin text-sm tabular-nums text-muted">{t("how.wobbleValue", { j: (jitter * 100).toFixed(1), s: (shimmer * 100).toFixed(0) })}</span>
                <button type="button" onClick={() => playWobble(wobble)} className="flex min-h-11 items-center gap-1.5 rounded-xl border border-border px-3 text-sm hover:border-accent">
                  <PlayIcon size={15} /> {t("how.playSound")}
                </button>
              </div>
            </div>
          )}

          {reduced && <p className="mt-3 text-xs text-muted">{t("how.reduced")}</p>}
        </section>
      </div>
    </div>
  );
}

function FallbackList({ steps, current, onPick, reason, onLoad3d }: { steps: Step[]; current: number; onPick: (i: number) => void; reason: "no-webgl" | "lite" | null; onLoad3d: () => void }) {
  const { t, lang } = useI18n();
  return (
    <div className="p-5" data-testid="fallback-steps">
      {reason === "no-webgl" && <p className="mb-3 text-sm text-muted">{t("how.noWebgl")}</p>}
      {reason === "lite" && (
        <div className="mb-4 flex flex-wrap items-center gap-3 text-sm text-muted">
          <button type="button" onClick={onLoad3d} className="min-h-12 rounded-xl bg-accent px-5 font-medium text-on-accent hover:bg-accent-hover" data-testid="load-3d">
            {t("how.load3d")}
          </button>
          <span>{t("how.lite")}</span>
        </div>
      )}
      <ol className="space-y-2">
        {steps.map((s, i) => (
          <li key={s.title.en}>
            <button
              type="button"
              onClick={() => onPick(i)}
              aria-current={i === current ? "step" : undefined}
              className={`w-full rounded-xl border px-4 py-3 text-start ${i === current ? "border-accent bg-accent/10" : "border-border hover:border-accent"}`}
            >
              <span className="text-xs font-medium text-accent-ink">{t("how.stepOf", { n: i + 1, total: steps.length })}</span>
              <span className="block font-serif font-semibold">{s.title[lang]}</span>
              <span className="block text-sm text-muted">{s.caption[0][lang]}</span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
