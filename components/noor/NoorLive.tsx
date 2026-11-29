"use client";

import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { LiveConversation, type Caption, type LiveErrorCode, type LiveStatus } from "@/lib/live/session";
import type { LabelsResponse } from "@/lib/live/shared";
import { useActiveProfile, useData } from "@/lib/store/store";
import { useReducedMotion } from "../three/hooks";
import { CloseIcon, MicIcon, MicOffIcon, SendIcon } from "../ui/icons";

/** The orb: breathes when idle, swells with the user's voice and Noor's, spins a ring while checking labels. */
function Orb({ status, conv }: { status: LiveStatus; conv: React.RefObject<LiveConversation | null> }) {
  const halo = useRef<HTMLSpanElement>(null);
  const core = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced || (status !== "listening" && status !== "speaking")) {
      if (halo.current) halo.current.style.transform = "";
      if (core.current) core.current.style.transform = "";
      return;
    }
    let raf = 0;
    let smooth = 0;
    const tick = () => {
      const c = conv.current;
      const level = c ? (status === "speaking" ? c.outputLevel() * 2.2 : c.inputLevel * 3) : 0;
      smooth += (Math.min(level, 1) - smooth) * 0.25;
      if (halo.current) halo.current.style.transform = `scale(${1 + smooth * 0.55})`;
      if (core.current) core.current.style.transform = `scale(${1 + smooth * 0.08})`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [status, conv, reduced]);

  return (
    <span className="relative block h-56 w-56 sm:h-64 sm:w-64" aria-hidden="true">
      <span ref={halo} className="noor-halo absolute -inset-10 rounded-full transition-transform duration-100 will-change-transform" />
      {status === "checking" && (
        <span className="noor-checking absolute -inset-3 rounded-full border-2 border-transparent border-t-accent border-r-accent/40" />
      )}
      <span ref={core} className={`noor-orb absolute inset-0 rounded-full will-change-transform ${status === "idle" || status === "error" ? "noor-idle" : ""}`} />
    </span>
  );
}

function LabelsPanel({ result, names }: { result: LabelsResponse; names: string[] }) {
  const { t } = useI18n();
  return (
    <motion.details
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="group w-full border-t border-border pt-4 text-start"
      aria-label={t("noor.labels")}
      data-testid="noor-labels"
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm text-muted hover:text-text">
        <span className="transition-transform group-open:rotate-90 rtl:rotate-180 rtl:group-open:rotate-90">›</span>
        {t("noor.sources")}
        <span className="latin">· {names.join(" + ")}</span>
      </summary>
      <p className="eyebrow">{t("noor.labels")}</p>
      <p className="latin mt-1 text-lg font-semibold tracking-tight">{names.join(" + ")}</p>
      <ul className="mt-4 space-y-4">
        {result.mentions.map((m, i) => (
          <li key={i} className="latin">
            <p className="text-xs text-muted">
              <span className="font-medium capitalize text-text">{m.label}</span> · {m.section}
            </p>
            <blockquote className="mt-1 border-s-2 border-accent ps-3 text-[0.95rem] leading-relaxed">“{m.quote}”</blockquote>
          </li>
        ))}
        {result.notMentioned.map(([a, b]) => (
          <li key={`${a}-${b}`} className="text-[0.95rem] text-muted">
            {t("noor.notMentioned", { a, b })}
          </li>
        ))}
        {result.labels
          .filter((l) => !l.found)
          .map((l) => (
            <li key={l.medicine} className="text-[0.95rem] text-warn">
              {t("noor.labelNotFound", { name: l.medicine })}
            </li>
          ))}
      </ul>
      <p className="mt-4 flex flex-wrap gap-x-4 text-xs">
        {result.labels
          .filter((l) => l.found && l.url)
          .map((l) => (
            <a key={l.medicine} href={l.url} target="_blank" rel="noreferrer" className="latin inline-flex min-h-11 items-center text-accent-ink underline underline-offset-4">
              {l.title ?? l.medicine}
            </a>
          ))}
      </p>
    </motion.details>
  );
}

function Emergency({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  return (
    <motion.div role="alert" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="w-full rounded-2xl bg-danger p-5 text-start text-white" data-testid="noor-emergency">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-lg font-semibold">{t("noor.emergency.title")}</p>
          <p className="mt-1 text-sm text-white/90">{t("noor.emergency.body")}</p>
        </div>
        <button type="button" onClick={onClose} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-white/15" aria-label={t("common.close")}>
          <CloseIcon size={18} />
        </button>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <a href="tel:1122" className="inline-flex min-h-11 items-center rounded-full bg-white px-5 text-sm font-semibold text-danger">
          {t("noor.emergency.call1122")}
        </a>
        <a href="tel:115" className="inline-flex min-h-11 items-center rounded-full border border-white/60 px-5 text-sm font-semibold">
          {t("noor.emergency.call115")}
        </a>
      </div>
    </motion.div>
  );
}

/**
 * Noor, live. One tap opens a real-time voice call (Gemini Live): she hears you
 * as you speak, answers in your language, and can be interrupted mid-sentence.
 */
export function NoorLive({ variant = "page" }: { variant?: "hero" | "page" }) {
  const { t, lang } = useI18n();
  const profile = useActiveProfile();
  const { settings } = useData();
  const [status, setStatus] = useState<LiveStatus>("idle");
  const [captions, setCaptions] = useState<Caption[]>([]);
  const [labels, setLabels] = useState<{ result: LabelsResponse; names: string[] } | null>(null);
  const [error, setError] = useState<LiveErrorCode | null>(null);
  const [emergency, setEmergency] = useState(false);
  const [muted, setMuted] = useState(false);
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState("");
  const conv = useRef<LiveConversation | null>(null);

  const active = status !== "idle" && status !== "error";

  const start = useCallback(async () => {
    setError(null);
    setLabels(null);
    setCaptions([]);
    setMuted(false);
    const c = new LiveConversation({
      onStatus: setStatus,
      onCaption: (cap) =>
        setCaptions((prev) => {
          const i = prev.findIndex((p) => p.id === cap.id);
          const next = i === -1 ? [...prev, cap] : prev.map((p) => (p.id === cap.id ? cap : p));
          return next.slice(-6);
        }),
      onLabels: (result, names) => result && setLabels({ result, names }),
      onEmergency: () => setEmergency(true),
      onError: (code) => setError(code),
    });
    conv.current = c;
    await c.start({
      language: lang,
      ageGroup: profile.demo ? undefined : profile.ageGroup,
      // Saved medicines help Noor personalise answers; only sent when the user allows it.
      medicines: settings.agentConsent && !profile.demo ? profile.medicines : undefined,
    });
  }, [lang, profile, settings.agentConsent]);

  const stop = useCallback(() => {
    conv.current?.stop();
    conv.current = null;
  }, []);

  useEffect(() => () => conv.current?.stop(), []);

  const statusText = error ? t(`noor.err.${error}`) : status === "idle" ? "" : t(`noor.status.${status}`);
  const shown = captions.filter((c) => c.text.trim());

  return (
    <section className={`flex w-full flex-col items-center text-center ${variant === "hero" ? "" : "min-h-[calc(100dvh-4rem)] justify-center py-10"}`} aria-labelledby="noor-title" data-testid="noor">
      <p className="eyebrow">{t("noor.eyebrow")}</p>
      <h1 id="noor-title" className="display mt-4 max-w-5xl text-[2.6rem] sm:text-[4.4rem]">
        {t("noor.title")}
        <span className="block text-muted">{t("noor.titleAlt")}</span>
      </h1>
      <p className="mt-5 max-w-xl text-[1.05rem] leading-relaxed text-muted sm:text-lg">{t("noor.sub")}</p>

      <div className="mt-12 flex w-full max-w-xl flex-col items-center gap-8">
        <AnimatePresence>{emergency && <Emergency onClose={() => setEmergency(false)} />}</AnimatePresence>

        <button
          type="button"
          onClick={active ? undefined : start}
          disabled={status === "connecting"}
          aria-label={active ? statusText || t("noor.start") : t("noor.start")}
          className="group relative rounded-full outline-offset-8 transition-transform active:scale-[0.98] disabled:cursor-wait"
          data-testid="noor-orb"
          tabIndex={active ? -1 : 0}
        >
          <Orb status={status} conv={conv} />
          {!active && (
            <span className="absolute inset-0 flex items-center justify-center text-[#111113]">
              <MicIcon size={40} />
            </span>
          )}
        </button>

        <p className={`min-h-7 text-base font-medium ${error ? "text-danger" : status === "idle" ? "text-muted" : ""}`} role="status" aria-live="polite" data-testid="noor-status">
          {statusText}
        </p>

        {active ? (
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                conv.current?.setMuted(!muted);
                setMuted(!muted);
              }}
              aria-pressed={muted}
              aria-label={muted ? t("noor.unmute") : t("noor.mute")}
              className={`flex h-14 w-14 items-center justify-center rounded-full border ${muted ? "border-danger bg-danger text-white" : "border-border hover:bg-subtle"}`}
            >
              {muted ? <MicOffIcon /> : <MicIcon />}
            </button>
            <button type="button" onClick={stop} className="btn-primary flex h-14 items-center rounded-full px-8 text-base font-semibold" data-testid="noor-end">
              {t("noor.end")}
            </button>
            <button type="button" onClick={() => setTyping((v) => !v)} className="flex h-14 items-center rounded-full border border-border px-5 text-sm hover:bg-subtle" aria-expanded={typing}>
              {t("noor.typeInstead")}
            </button>
          </div>
        ) : (
          <button type="button" onClick={start} className="btn-primary flex h-14 items-center gap-2 rounded-full px-8 text-base font-semibold" data-testid="noor-start">
            {t("noor.start")}
          </button>
        )}

        {active && typing && (
          <form
            className="flex w-full items-center gap-2 border-b border-border pb-2"
            onSubmit={(e) => {
              e.preventDefault();
              conv.current?.sendText(draft);
              setDraft("");
            }}
          >
            <label htmlFor="noor-text" className="sr-only">
              {t("noor.typePlaceholder")}
            </label>
            <input
              id="noor-text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={t("noor.typePlaceholder")}
              dir="auto"
              maxLength={500}
              autoFocus
              className="min-h-12 w-full min-w-0 bg-transparent text-base outline-none placeholder:text-muted"
              data-testid="noor-text"
            />
            <button type="submit" disabled={!draft.trim()} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ink text-on-ink disabled:opacity-30" aria-label={t("noor.send")}>
              <SendIcon size={17} />
            </button>
          </form>
        )}

        {shown.length > 0 && (
          <ol className="w-full space-y-4 text-start" aria-live="polite" data-testid="noor-captions">
            {shown.map((c) => (
              <motion.li key={c.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: c.final || c.role === "noor" ? 1 : 0.7, y: 0 }}>
                <p className="eyebrow">{c.role === "user" ? t("noor.you") : t("noor.noor")}</p>
                <p dir="auto" className={`mt-1 leading-relaxed ${c.role === "noor" ? "text-xl font-medium tracking-tight" : "text-base text-muted"}`}>
                  {c.text}
                </p>
              </motion.li>
            ))}
          </ol>
        )}

        {labels && <LabelsPanel result={labels.result} names={labels.names} />}

        {!active && shown.length === 0 && (
          <div className="w-full">
            <p className="eyebrow">{t("noor.try")}</p>
            <ul className="mt-3 space-y-2">
              {(["noor.example1", "noor.example2", "noor.example3"] as const).map((k) => (
                <li key={k} dir="auto" className="text-lg font-medium tracking-tight text-text/80">
                  “{t(k)}”
                </li>
              ))}
            </ul>
          </div>
        )}

        <p className="max-w-md text-xs leading-relaxed text-muted">{t("noor.privacy")}</p>
      </div>
    </section>
  );
}
