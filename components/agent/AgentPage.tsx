"use client";

import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { startCapture, type Capture } from "@/lib/agent/capture";
import { languageInfo, REPLY_LANGUAGES } from "@/lib/agent/languages";
import { emptyAgentState, type AgentResponse, type AgentState } from "@/lib/agent/schemas";
import { postJson } from "@/lib/client/api";
import { AppError, type ErrorCode } from "@/lib/errors";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { speakIn, stopSpeaking } from "@/lib/speech";
import { addCheck, newId, updateSettings } from "@/lib/store/ops";
import type { MedicineCheck } from "@/lib/store/schema";
import { update, useActiveProfile, useData } from "@/lib/store/store";
import { MedicineResultCard, SeverityBadge } from "../medicines/MedicineResultCard";
import { ErrorNote } from "../ui/ErrorNote";
import { LogoMark } from "../ui/Logo";
import { SetupBanner } from "../ui/SetupBanner";
import { ResultSkeleton } from "../ui/Skeleton";
import { useToast } from "../ui/Toast";
import { AlertIcon, CheckIcon, MicIcon, PlusIcon, SendIcon, StopIcon } from "../ui/icons";

type Phase = "idle" | "listening" | "thinking" | "speaking";

interface Turn {
  id: string;
  role: "user" | "agent";
  text: string;
  lang?: string;
  data?: AgentResponse;
  checkId?: string;
}

interface Session {
  turns: Turn[];
  state: AgentState;
}

const storageKey = (profileId: string) => `medivox.agent.${profileId}`;

function loadSession(profileId: string): Session {
  try {
    const raw = sessionStorage.getItem(storageKey(profileId));
    if (raw) return JSON.parse(raw) as Session;
  } catch {
    // ignore
  }
  return { turns: [], state: emptyAgentState() };
}

export function AgentPage() {
  const { t, lang } = useI18n();
  const profile = useActiveProfile();
  const { settings } = useData();
  const toast = useToast();
  const [session, setSession] = useState<Session>(() => ({ turns: [], state: emptyAgentState() }));
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [level, setLevel] = useState(0);
  const [text, setText] = useState("");
  const [replyLanguage, setReplyLanguage] = useState<string>("auto");
  const [speakReplies, setSpeakReplies] = useState(true);
  const [handsFree, setHandsFree] = useState(false);
  const [useProfile, setUseProfile] = useState(true);
  const [error, setError] = useState<ErrorCode | "noSpeech" | null>(null);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const captureRef = useRef<Capture | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const sessionRef = useRef(session);
  const listenRef = useRef<() => void>(() => {});
  // The microphone callbacks outlive a render, so they call the latest sendTurn through a ref
  // (otherwise a clip recorded right after load could be saved to the placeholder profile).
  const sendTurnRef = useRef<(input: { audio: { mimeType: "audio/wav"; data: string } }) => Promise<void>>(async () => {});

  // Memory lives in this tab only (sessionStorage), per profile.
  if (loadedFor !== profile.id && profile.id !== "placeholder") {
    setLoadedFor(profile.id);
    setSession(loadSession(profile.id));
  }
  useEffect(() => {
    sessionRef.current = session;
    if (loadedFor) {
      try {
        sessionStorage.setItem(storageKey(loadedFor), JSON.stringify(session));
      } catch {
        // ignore
      }
    }
  }, [session, loadedFor]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [session.turns.length, phase]);

  useEffect(
    () => () => {
      captureRef.current?.cancel();
      stopSpeaking();
      audioRef.current?.pause();
    },
    [],
  );

  const afterSpeaking = useCallback(() => {
    setPhase("idle");
    if (handsFree) setTimeout(() => listenRef.current(), 300);
  }, [handsFree]);

  const speak = useCallback(
    async (res: AgentResponse) => {
      if (!speakReplies) {
        afterSpeaking();
        return;
      }
      const spoken = [res.reply, res.followUpQuestion].filter(Boolean).join(" ");
      setPhase("speaking");
      if (res.audio) {
        // A blob: URL (not data:) so the strict Content Security Policy allows playback.
        const bin = atob(res.audio.data);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const url = URL.createObjectURL(new Blob([bytes], { type: res.audio.mimeType }));
        const audio = new Audio(url);
        audioRef.current = audio;
        const done = () => {
          URL.revokeObjectURL(url);
          afterSpeaking();
        };
        audio.onended = done;
        audio.onerror = done;
        try {
          await audio.play();
          return;
        } catch {
          // fall back to the browser's voice
        }
      }
      const info = languageInfo(res.replyLanguage);
      // Some browsers never fire "end" for speech; a watchdog based on the text length frees the UI.
      let finished = false;
      const once = () => {
        if (finished) return;
        finished = true;
        clearTimeout(watchdog);
        afterSpeaking();
      };
      const watchdog = setTimeout(once, 4000 + (spoken.length / 12 / settings.speechRate) * 1000);
      const outcome = await speakIn(spoken, info.speech, settings.speechRate, once);
      if (outcome !== "started") {
        setVoiceNote(t("agent.noVoice", { lang: info.native }));
        once();
      }
    },
    [speakReplies, afterSpeaking, settings.speechRate, t],
  );

  const sendTurn = useCallback(
    async (input: { text: string } | { audio: { mimeType: "audio/wav"; data: string } }) => {
      setError(null);
      setVoiceNote(null);
      setPhase("thinking");
      const current = sessionRef.current;
      const userTurn: Turn | null = "text" in input ? { id: newId(), role: "user", text: input.text } : null;
      if (userTurn) setSession((s) => ({ ...s, turns: [...s.turns, userTurn] }));
      const history = current.turns.slice(-12).map((x) => ({ role: x.role, text: x.text.slice(0, 2000) }));
      const res = await postJson<AgentResponse>(
        "/api/agent",
        {
          ...input,
          history,
          state: current.state,
          profile: useProfile ? { ageGroup: profile.ageGroup, medicines: profile.medicines.slice(0, 20) } : null,
          uiLanguage: lang,
          replyLanguage,
          speak: speakReplies,
        },
        90_000,
      );
      if (!res.ok) {
        setPhase("idle");
        setError(res.code);
        return;
      }
      const data = res.data;
      // Save any medicine check into the active profile's history.
      let checkId: string | undefined;
      if (data.check) {
        const check: MedicineCheck = {
          id: newId(),
          createdAt: Date.now(),
          medicines: data.check.medicines.map((m) => ({ input: m.name, status: m.status, ingredients: m.ingredients })),
          result: data.check.result,
          language: "en",
        };
        checkId = check.id;
        const pid = profile.id;
        update((d) => addCheck(d, pid, check));
        toast.show(t("agent.savedCheck", { name: profile.name }));
      }
      setSession((s) => ({
        state: data.state,
        turns: [
          ...s.turns,
          ...(userTurn ? [] : [{ id: newId(), role: "user" as const, text: data.transcript }]),
          { id: newId(), role: "agent", text: [data.reply, data.followUpQuestion].filter(Boolean).join(" "), lang: data.replyLanguage, data, checkId },
        ],
      }));
      await speak(data);
    },
    [lang, replyLanguage, speakReplies, useProfile, profile, speak, t, toast],
  );

  useEffect(() => {
    sendTurnRef.current = sendTurn;
  }, [sendTurn]);

  /** Tap once to listen; it sends by itself after you stop speaking, or tap again to send. */
  const listen = useCallback(async () => {
    if (phase === "speaking") {
      stopSpeaking();
      audioRef.current?.pause();
    }
    setError(null);
    let cap: Capture;
    try {
      cap = await startCapture();
    } catch (err) {
      setError(err instanceof AppError ? err.code : "no_microphone");
      setPhase("idle");
      return;
    }
    captureRef.current = cap;
    setPhase("listening");
    const tick = () => {
      if (captureRef.current !== cap) return;
      setLevel(cap.level());
      if (cap.ended()) finishListening();
      else setTimeout(tick, 80);
    };
    tick();
  }, [phase]);
  useEffect(() => {
    listenRef.current = () => void listen();
  }, [listen]);

  function finishListening() {
    const cap = captureRef.current;
    captureRef.current = null;
    setLevel(0);
    if (!cap) return;
    const clip = cap.stop();
    if (!clip) {
      setPhase("idle");
      setError("noSpeech");
      return;
    }
    void sendTurnRef.current({ audio: clip });
  }

  function cancelListening() {
    captureRef.current?.cancel();
    captureRef.current = null;
    setLevel(0);
    setPhase("idle");
  }

  function newConversation() {
    stopSpeaking();
    audioRef.current?.pause();
    cancelListening();
    setSession({ turns: [], state: emptyAgentState() });
    toast.show(t("agent.cleared"));
  }

  const consent = settings.agentConsent;
  const busy = phase === "thinking";

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto" data-testid="agent">
        <div className="mx-auto w-full max-w-[760px] px-4 pb-6 pt-6 sm:px-6">
          <SetupBanner />
          <header className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="font-serif text-2xl font-semibold tracking-tight sm:text-3xl">{t("agent.title")}</h1>
              <p className="mt-1 max-w-xl text-sm text-muted">{t("agent.subtitle")}</p>
            </div>
            {session.turns.length > 0 && (
              <button type="button" onClick={newConversation} className="flex min-h-11 items-center gap-1.5 rounded-xl border border-border px-3 text-sm hover:border-accent">
                <PlusIcon size={16} /> {t("agent.newChat")}
              </button>
            )}
          </header>

          {!consent ? (
            <div className="mt-6 rounded-2xl border border-border bg-card p-5 shadow-soft" data-testid="agent-consent">
              <h2 className="font-serif text-lg font-semibold">{t("agent.consentTitle")}</h2>
              <p className="mt-2 text-[0.95rem] leading-relaxed">{t("agent.consentBody")}</p>
              <button type="button" onClick={() => update((d) => updateSettings(d, { agentConsent: true }))} className="mt-4 min-h-11 rounded-xl bg-accent px-5 text-sm font-medium text-on-accent hover:bg-accent-hover" data-testid="agent-agree">
                {t("agent.agree")}
              </button>
            </div>
          ) : (
            <>
              <details className="mt-4 rounded-2xl border border-border bg-card px-4 py-1 text-sm">
                <summary className="min-h-11 cursor-pointer py-2.5 font-medium">{t("settings.title")}</summary>
                <div className="grid gap-3 pb-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1">
                    <span className="text-muted">{t("agent.replyIn")}</span>
                    <select value={replyLanguage} onChange={(e) => setReplyLanguage(e.target.value)} className="min-h-11 rounded-xl border border-border bg-bg px-3" data-testid="agent-reply-language">
                      <option value="auto">{t("agent.auto")}</option>
                      {REPLY_LANGUAGES.map((l) => (
                        <option key={l.code} value={l.code}>
                          {l.native} ({l.name})
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="flex flex-col justify-end gap-1">
                    {[
                      [speakReplies, setSpeakReplies, t("agent.speakReplies")] as const,
                      [handsFree, setHandsFree, t("agent.handsFree")] as const,
                      [useProfile, setUseProfile, t("agent.useProfile", { name: profile.name })] as const,
                    ].map(([value, set, label]) => (
                      <label key={label} className="flex min-h-11 items-center gap-2.5">
                        <input type="checkbox" checked={value} onChange={(e) => set(e.target.checked)} className="h-5 w-5 accent-[var(--accent)]" />
                        {label}
                      </label>
                    ))}
                  </div>
                </div>
              </details>

              {session.turns.length === 0 && phase === "idle" && (
                <div className="mt-6">
                  <p className="text-sm font-medium text-muted">{t("agent.examples")}</p>
                  <div className="mt-2 flex flex-col gap-2">
                    {(["agent.ex1", "agent.ex2", "agent.ex3"] as const).map((k, i) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => void sendTurn({ text: t(k) })}
                        style={{ animationDelay: `${60 * i}ms` }}
                        className="vc-rise min-h-11 rounded-xl border border-border bg-card px-4 py-2 text-start text-[0.95rem] hover:border-accent"
                        dir="auto"
                        data-testid="agent-example"
                      >
                        “{t(k)}”
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <ol className="mt-6 flex flex-col gap-5" aria-label={t("chat.conversation")} aria-live="polite">
                <AnimatePresence initial={false}>
                  {session.turns.map((turn) => (
                    <motion.li key={turn.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", stiffness: 380, damping: 32 }}>
                      {turn.role === "user" ? (
                        <div className="flex justify-end">
                          <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl bg-sidebar px-4 py-2.5" dir="auto" data-testid="agent-user">
                            <span className="sr-only">{t("agent.you")}: </span>
                            {turn.text}
                          </p>
                        </div>
                      ) : (
                        <AgentTurn turn={turn} profile={profile} />
                      )}
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ol>

              {phase === "thinking" && (
                <div className="mt-5">
                  <ResultSkeleton label={t("agent.thinking")} />
                </div>
              )}
              {error && (
                <div className="mt-5">
                  <ErrorNote message={error === "noSpeech" ? t("agent.noSpeech") : t(`err.${error}`)} testId="agent-error" />
                </div>
              )}
              {voiceNote && (
                <p className="mt-3 text-sm text-muted" role="status" data-testid="agent-voice-note">
                  {voiceNote}
                </p>
              )}
              <p className="mt-6 text-xs text-muted">{t("agent.privacy")}</p>
              <div ref={bottomRef} />
            </>
          )}
        </div>
      </div>

      {consent && (
        <div className="no-print border-t border-border bg-bg/95 px-3 pb-3 pt-3 backdrop-blur sm:px-6">
          <div className="mx-auto flex w-full max-w-[760px] flex-col items-center gap-3">
            <MicOrb
              phase={phase}
              level={level}
              label={phase === "listening" ? t("agent.tapToSend") : phase === "speaking" ? t("agent.stopSpeaking") : t("agent.micLabel")}
              onClick={() => {
                if (phase === "listening") finishListening();
                else if (phase === "speaking") {
                  stopSpeaking();
                  audioRef.current?.pause();
                  setPhase("idle");
                } else if (!busy) void listen();
              }}
              disabled={busy}
            />
            <p className="text-sm text-muted" aria-live="polite" data-testid="agent-phase">
              {phase === "listening" ? t("agent.listening") : phase === "thinking" ? t("agent.thinking") : phase === "speaking" ? t("agent.speaking") : t("agent.tapToSpeak")}
              {phase === "listening" && (
                <button type="button" onClick={cancelListening} className="ms-3 min-h-11 underline underline-offset-2">
                  {t("agent.cancel")}
                </button>
              )}
            </p>
            <form
              className="flex w-full items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                const v = text.trim();
                if (!v || busy) return;
                setText("");
                void sendTurn({ text: v });
              }}
            >
              <label htmlFor="agent-text" className="sr-only">
                {t("agent.typeLabel")}
              </label>
              <input
                id="agent-text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                dir="auto"
                maxLength={2000}
                placeholder={t("agent.typePlaceholder")}
                className="min-h-12 w-full min-w-0 flex-1 rounded-2xl border border-border bg-card px-4 outline-none placeholder:text-ellipsis placeholder:text-muted focus:border-accent"
                disabled={busy}
              />
              <button type="submit" disabled={busy || !text.trim()} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent hover:bg-accent-hover disabled:opacity-40" aria-label={t("agent.send")}>
                <SendIcon size={18} />
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function MicOrb({ phase, level, label, onClick, disabled }: { phase: Phase; level: number; label: string; onClick: () => void; disabled: boolean }) {
  return (
    <div className="relative flex h-24 w-24 items-center justify-center">
      {/* Rings: transform and opacity only. */}
      <motion.span
        aria-hidden="true"
        className="absolute inset-0 rounded-full bg-accent/20"
        animate={phase === "listening" ? { scale: 1 + level * 0.45, opacity: 0.9 } : phase === "speaking" ? { scale: [1, 1.18, 1], opacity: [0.7, 0.35, 0.7] } : { scale: 1, opacity: 0.5 }}
        transition={phase === "speaking" ? { duration: 1.4, repeat: Infinity, ease: "easeInOut" } : { type: "spring", stiffness: 300, damping: 20 }}
      />
      <motion.button
        type="button"
        onClick={onClick}
        disabled={disabled}
        whileTap={{ scale: 0.94 }}
        className={`relative flex h-20 w-20 items-center justify-center rounded-full shadow-soft disabled:opacity-60 ${phase === "listening" ? "bg-danger text-white" : "bg-accent text-on-accent hover:bg-accent-hover"}`}
        aria-label={label}
        aria-pressed={phase === "listening"}
        data-testid="agent-mic"
      >
        {phase === "listening" ? <SendIcon size={30} /> : phase === "speaking" ? <StopIcon size={28} /> : <MicIcon size={32} />}
      </motion.button>
    </div>
  );
}

function AgentTurn({ turn, profile }: { turn: Turn; profile: ReturnType<typeof useActiveProfile> }) {
  const { t } = useI18n();
  const d = turn.data;
  const info = languageInfo(turn.lang);
  const check = turn.checkId ? profile.checks.find((c) => c.id === turn.checkId) : undefined;
  return (
    <div className="flex gap-3" data-testid="agent-reply">
      <div className="mt-1 shrink-0">
        <LogoMark size={26} />
      </div>
      <div className="min-w-0 flex-1 space-y-3">
        {d?.escalation?.level === "emergency" && (
          <div role="alert" className="rounded-2xl border border-danger/50 bg-danger/10 p-4" data-testid="agent-emergency">
            <p className="flex items-center gap-2 font-semibold">
              <AlertIcon className="text-danger" /> {d.escalation.message}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <a href="tel:1122" className="flex min-h-12 items-center rounded-xl bg-danger px-5 font-semibold text-white">
                {t("agent.emergencyCall")}
              </a>
              <a href="tel:115" className="flex min-h-12 items-center rounded-xl border border-danger/50 px-5 font-medium">
                {t("agent.edhiCall")}
              </a>
            </div>
          </div>
        )}
        <div lang={info.code} dir={info.rtl ? "rtl" : "ltr"} className="font-serif text-[1.08rem] leading-relaxed" data-testid="agent-reply-text">
          <span className="sr-only">{t("agent.noor")}: </span>
          {d?.reply ?? turn.text}
        </div>
        {d?.followUpQuestion && (
          <p lang={info.code} dir={info.rtl ? "rtl" : "ltr"} className="rounded-xl border border-accent/40 bg-accent/10 px-4 py-2.5" data-testid="agent-followup">
            <span className="block text-xs font-medium text-accent-ink" lang="">
              {t("agent.followUp")}
            </span>
            {d.followUpQuestion}
          </p>
        )}
        {d?.escalation?.level === "professional" && (
          <p className="flex items-center gap-2 rounded-xl border border-warn/50 bg-warn/10 px-4 py-2.5 text-sm font-medium" data-testid="agent-professional">
            <AlertIcon size={16} className="text-warn" /> {t("agent.professional")}
          </p>
        )}
        {d && d.nextSteps.length > 0 && (
          <div>
            <p className="text-xs font-medium text-muted">{t("agent.nextSteps")}</p>
            <ul lang={info.code} dir={info.rtl ? "rtl" : "ltr"} className="mt-1 space-y-1">
              {d.nextSteps.map((s) => (
                <li key={s} className="flex items-start gap-2">
                  <CheckIcon size={16} className="mt-1 shrink-0 text-ok" /> <span>{s}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {d?.comparison && (
          <div className="rounded-xl border border-border bg-card p-4 text-sm" data-testid="agent-comparison">
            <p className="font-medium">{t("agent.compareTitle")}</p>
            <ul className="mt-2 space-y-1.5">
              {d.comparison.options.map((o) => (
                <li key={o.option} className="flex items-center justify-between gap-2">
                  <span className="latin font-medium">{o.option}</span>
                  {o.highest === "none" ? (
                    <span className="text-muted">{t("res.status.none_found_in_labels")}</span>
                  ) : (
                    <SeverityBadge severity={o.highest as "severe" | "moderate" | "mild" | "unknown"} label={t(`res.sev.${o.highest as "severe"}`)} />
                  )}
                </li>
              ))}
            </ul>
            <p className="mt-2">{d.comparison.best ? t("agent.compareBest", { name: d.comparison.best }) : t("agent.compareNone")}</p>
            <p className="mt-1 text-xs text-muted">{t("agent.compareNote")}</p>
          </div>
        )}
        {check && <MedicineResultCard check={check} />}
        {d && d.toolCalls.length > 0 && (
          <details className="text-xs text-muted">
            <summary className="min-h-11 cursor-pointer py-2">{t("agent.tools")}</summary>
            <ul className="space-y-1" lang="en" dir="ltr">
              {d.toolCalls.map((c, i) => (
                <li key={i}>
                  <span className="font-medium">{t(`agent.tool.${c.name}`)}:</span> {c.summary}
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </div>
  );
}
