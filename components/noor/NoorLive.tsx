"use client";

import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { LiveConversation, type Caption, type LiveErrorCode, type LiveStatus } from "@/lib/live/session";
import type { LabelsResponse } from "@/lib/live/shared";
import { useActiveProfile, useData } from "@/lib/store/store";
import { useReducedMotion } from "../three/hooks";
import { CloseIcon, MicIcon, MicOffIcon, SendIcon } from "../ui/icons";

/**
 * Noor is a capsule. It floats when idle, its two halves pull apart with the
 * user's voice and Noor's (transform only), and it spins while checking.
 */
function Capsule({ status, conv }: { status: LiveStatus; conv: React.RefObject<LiveConversation | null> }) {
  const top = useRef<HTMLSpanElement>(null);
  const bottom = useRef<HTMLSpanElement>(null);
  const glow = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const reset = () => {
      if (top.current) top.current.style.transform = "";
      if (bottom.current) bottom.current.style.transform = "";
      if (glow.current) glow.current.style.transform = "";
    };
    if (reduced || (status !== "listening" && status !== "speaking")) return reset();
    let raf = 0;
    let smooth = 0;
    const tick = () => {
      const c = conv.current;
      const level = c ? (status === "speaking" ? c.outputLevel() * 2.4 : c.inputLevel * 3.2) : 0;
      smooth += (Math.min(level, 1) - smooth) * 0.28;
      const gap = 2 + smooth * 26;
      if (top.current) top.current.style.transform = `translateY(${-gap}px)`;
      if (bottom.current) bottom.current.style.transform = `translateY(${gap}px)`;
      if (glow.current) glow.current.style.transform = `scale(${1 + smooth * 0.6})`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      reset();
    };
  }, [status, conv, reduced]);

  const live = status === "listening" || status === "speaking";
  return (
    <span className="relative flex h-72 w-72 items-center justify-center sm:h-80 sm:w-80" aria-hidden="true">
      {live && (
        <>
          <span className="ring-pulse absolute inset-6 rounded-full border border-accent/50" />
          <span className="ring-pulse absolute inset-6 rounded-full border border-accent/40 [animation-delay:1.1s]" />
        </>
      )}
      <span className="glass absolute inset-8 rounded-full" />
      <span className={`capsule ${status === "checking" ? "capsule-checking" : status === "idle" || status === "error" || status === "connecting" ? "capsule-idle" : ""}`}>
        <span ref={glow} className="capsule-shadow" />
        <span ref={top} className="capsule-half capsule-top" />
        <span ref={bottom} className="capsule-half capsule-bottom" />
      </span>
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
    <section className={`flex w-full flex-col items-center text-center ${variant === "hero" ? "" : "min-h-[calc(100dvh-7rem)] justify-center py-6"}`} aria-labelledby="noor-title" data-testid="noor">
      <p className="glass inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium text-muted">
        <span className="relative flex h-2 w-2">
          <span className="ring-pulse absolute inset-0 rounded-full bg-accent" />
          <span className="relative h-2 w-2 rounded-full bg-accent" />
        </span>
        {t("noor.eyebrow")}
      </p>
      <h1 id="noor-title" className="display mt-4 max-w-5xl text-[2.6rem] sm:text-[4.4rem]">
        {t("noor.title")}
        <span className="text-gradient block pb-1">{t("noor.titleAlt")}</span>
      </h1>
      <p className="mt-5 max-w-xl text-[1.05rem] leading-relaxed text-muted sm:text-lg">{t("noor.sub")}</p>

      <div className="mt-6 flex w-full max-w-xl flex-col items-center gap-6">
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
          <Capsule status={status} conv={conv} />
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
