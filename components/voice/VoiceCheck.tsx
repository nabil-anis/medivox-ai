"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { VoiceAnalysis } from "@/lib/audio/analyze";
import { startRecorder, type RecorderHandle } from "@/lib/audio/recorder";
import { compactSpectrum, runAnalysisInWorker } from "@/lib/audio/runAnalysis";
import { isQueueable, postJson } from "@/lib/client/api";
import { AppError, type ErrorCode } from "@/lib/errors";
import type { VoiceAiResult } from "@/lib/gemini/schemas";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { LIMITS } from "@/lib/limits";
import { makeSampleVoice } from "@/lib/sampleVoice";
import { addVoiceSession, enqueue, newId, updateVoiceSession } from "@/lib/store/ops";
import type { VoiceSession } from "@/lib/store/schema";
import { update, useActiveProfile } from "@/lib/store/store";
import { StatusStage } from "../three/StatusStage";
import { ErrorNote } from "../ui/ErrorNote";
import { ResultSkeleton } from "../ui/Skeleton";
import { CloseIcon, MicIcon, SparkIcon } from "../ui/icons";
import { LiveWaveform } from "./LiveWaveform";

type Phase =
  | { name: "consent" }
  | { name: "ready" }
  | { name: "quiet"; recorder: RecorderHandle }
  | { name: "recording"; recorder: RecorderHandle }
  | { name: "analyzing" }
  | { name: "rejected"; analysis: VoiceAnalysis }
  | { name: "explaining" }
  | { name: "explain-failed"; sessionId: string; code: ErrorCode }
  | { name: "mic-error"; code: ErrorCode | "analysis" };

export const QUIET_SECONDS = 0.75;
export const RECORD_SECONDS = LIMITS.recordSeconds;

export function VoiceCheck({ onComplete, onCancel }: { onComplete: (sessionId: string) => void; onCancel: () => void }) {
  const { t, lang } = useI18n();
  const profile = useActiveProfile();
  const [phase, setPhase] = useState<Phase>({ name: "consent" });
  const [note, setNote] = useState("");
  const [remaining, setRemaining] = useState<number>(RECORD_SECONDS);
  const recorderRef = useRef<RecorderHandle | null>(null);
  const cancelledRef = useRef(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(
    () => () => {
      cancelledRef.current = true;
      recorderRef.current?.stop();
    },
    [],
  );

  useEffect(() => {
    headingRef.current?.focus();
  }, [phase.name]);

  /** Save the measurements to the profile first, so nothing is lost if the AI step fails. */
  async function finish(analysis: VoiceAnalysis, sample: boolean) {
    if (!analysis.quality.ok || !analysis.features) {
      setPhase({ name: "rejected", analysis });
      return;
    }
    const session: VoiceSession = {
      id: newId(),
      createdAt: Date.now(),
      features: analysis.features,
      quality: analysis.quality.rating,
      userNote: note.trim(),
      result: null,
      spectrum: compactSpectrum(analysis.spectrum),
      language: lang,
      ...(sample ? { sample: true } : {}),
    };
    const profileId = profile.id;
    update((d) => addVoiceSession(d, profileId, session));
    await explain(session, profileId);
  }

  async function explain(session: VoiceSession, profileId: string) {
    setPhase({ name: "explaining" });
    const res = await postJson<{ result: VoiceAiResult }>("/api/explain-voice", {
      features: session.features,
      quality: session.quality,
      userNote: session.userNote,
      language: session.language,
    });
    if (res.ok) {
      update((d) => updateVoiceSession(d, profileId, session.id, { result: res.data.result, pending: false, errorCode: undefined }));
      onComplete(session.id);
      return;
    }
    if (isQueueable(res.code)) {
      // Offline: keep the numbers and add the explanation when the connection returns.
      update((d) => enqueue(updateVoiceSession(d, profileId, session.id, { pending: true }), { id: newId(), profileId, kind: "explain-voice", refId: session.id, createdAt: Date.now() }));
    }
    setPhase({ name: "explain-failed", sessionId: session.id, code: res.code });
  }

  async function begin() {
    cancelledRef.current = false;
    let recorder: RecorderHandle;
    try {
      recorder = await startRecorder();
    } catch (err) {
      setPhase({ name: "mic-error", code: err instanceof AppError ? err.code : "no_microphone" });
      return;
    }
    recorderRef.current = recorder;
    setPhase({ name: "quiet", recorder });
    const quietSamples = Math.round(QUIET_SECONDS * recorder.sampleRate);
    const totalSamples = Math.round((QUIET_SECONDS + RECORD_SECONDS) * recorder.sampleRate);

    await new Promise<void>((resolve) => {
      let shownRecording = false;
      const tick = () => {
        if (cancelledRef.current) return;
        const n = recorder.length();
        if (n >= quietSamples && !shownRecording) {
          shownRecording = true;
          setPhase({ name: "recording", recorder });
        }
        if (shownRecording) setRemaining(Math.max(0, Math.ceil((totalSamples - n) / recorder.sampleRate)));
        if (n >= totalSamples) resolve();
        else setTimeout(tick, 100);
      };
      tick();
    });

    if (cancelledRef.current) return;
    const all = recorder.stop();
    recorderRef.current = null;
    setPhase({ name: "analyzing" });
    try {
      const analysis = await runAnalysisInWorker(all.slice(quietSamples, totalSamples), all.slice(0, quietSamples), recorder.sampleRate);
      await finish(analysis, false);
    } catch {
      setPhase({ name: "mic-error", code: "analysis" });
    }
  }

  async function trySample() {
    setPhase({ name: "analyzing" });
    try {
      const sr = 48000;
      const { voice, noise } = makeSampleVoice(sr, RECORD_SECONDS);
      const analysis = await runAnalysisInWorker(voice, noise, sr);
      await finish(analysis, true);
    } catch {
      setPhase({ name: "mic-error", code: "analysis" });
    }
  }

  function cancel() {
    cancelledRef.current = true;
    recorderRef.current?.stop();
    recorderRef.current = null;
    onCancel();
  }

  const primaryBtn = "flex min-h-11 items-center justify-center gap-2 rounded-xl bg-accent px-5 text-sm font-medium text-on-accent hover:bg-accent-hover";
  const secondaryBtn = "flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border px-4 text-sm hover:border-accent";

  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-soft sm:p-6" aria-labelledby="voice-heading" data-testid="voice-check">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/15 text-accent-ink">
            <MicIcon />
          </span>
          <h2 id="voice-heading" ref={headingRef} tabIndex={-1} className="font-serif text-xl font-semibold outline-none">
            {t("voice.title")}
          </h2>
        </div>
        <button type="button" onClick={cancel} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-subtle hover:text-text" aria-label={t("voice.close")}>
          <CloseIcon />
        </button>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={phase.name} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
          {phase.name === "consent" && (
            <div className="space-y-4 text-[0.95rem]">
              <div className="rounded-xl bg-subtle p-4">
                <h3 className="mb-2 font-medium">{t("voice.consentTitle")}</h3>
                <ul className="list-disc space-y-1.5 ps-5 text-text/90">
                  <li>{t("voice.consentRecorded")}</li>
                  <li>{t("voice.consentMeasured")}</li>
                  <li>
                    <strong>{t("voice.consentSent")}</strong>
                  </li>
                  <li>{t("voice.consentSaved", { name: profile.name })}</li>
                </ul>
              </div>
              <p className="text-sm text-muted">{t("voice.notDiagnosis")}</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => setPhase({ name: "ready" })} className={primaryBtn} data-testid="voice-agree">
                  {t("voice.agree")}
                </button>
                <button type="button" onClick={cancel} className={secondaryBtn}>
                  {t("voice.notNow")}
                </button>
              </div>
            </div>
          )}

          {phase.name === "ready" && (
            <div className="space-y-4">
              <ol className="list-decimal space-y-1 ps-5 text-[0.95rem]">
                <li>{t("voice.step1")}</li>
                <li>{t("voice.step2")}</li>
                <li>{t("voice.step3")}</li>
              </ol>
              <div>
                <label htmlFor="voice-note" className="mb-1 block text-sm font-medium">
                  {t("voice.noteLabel")} <span className="font-normal text-muted">{t("voice.optional")}</span>
                </label>
                <textarea
                  id="voice-note"
                  value={note}
                  dir="auto"
                  maxLength={LIMITS.voiceNoteChars}
                  onChange={(e) => setNote(e.target.value)}
                  rows={2}
                  placeholder={t("voice.notePlaceholder")}
                  className="w-full resize-none rounded-xl border border-border bg-bg px-3 py-2 text-sm outline-none placeholder:text-muted focus:border-accent"
                />
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <button type="button" onClick={() => void begin()} className={primaryBtn} data-testid="start-recording">
                  <MicIcon size={17} /> {t("voice.start")}
                </button>
                <button type="button" onClick={() => void trySample()} className={secondaryBtn} data-testid="try-sample-voice">
                  <SparkIcon size={17} /> {t("voice.trySample")}
                </button>
              </div>
              <p className="text-xs text-muted">{t("voice.trySampleHelp")}</p>
            </div>
          )}

          {(phase.name === "quiet" || phase.name === "recording") && (
            <div className="space-y-4" aria-live="assertive">
              <div className="flex items-baseline justify-between">
                <p className="font-serif text-lg" data-testid="recording-instruction">
                  {phase.name === "quiet" ? t("voice.stayQuiet") : t("voice.sayAah")}
                </p>
                {phase.name === "recording" && (
                  <p className="latin text-2xl font-semibold tabular-nums text-accent-ink" aria-label={t("voice.secondsLeft", { n: remaining })}>
                    {remaining}s
                  </p>
                )}
              </div>
              <LiveWaveform analyser={phase.recorder.analyser} active={phase.name === "recording"} label={t("voice.waveform")} />
              <div className="h-1.5 overflow-hidden rounded-full bg-subtle" aria-hidden="true">
                <div
                  className="h-full origin-left bg-accent transition-transform duration-200 rtl:origin-right"
                  style={{ transform: `scaleX(${phase.name === "quiet" ? 0 : (RECORD_SECONDS - remaining) / RECORD_SECONDS})` }}
                />
              </div>
              <StatusStage stage="recording" />
            </div>
          )}

          {phase.name === "analyzing" && (
            <div className="space-y-3">
              <StatusStage stage="analyzing" />
              <ResultSkeleton label={t("voice.measuring")} />
            </div>
          )}

          {phase.name === "explaining" && (
            <div className="space-y-3">
              <StatusStage stage="explaining" />
              <ResultSkeleton label={t("voice.explaining")} />
            </div>
          )}

          {phase.name === "rejected" && (
            <div className="space-y-4" data-testid="quality-rejected">
              <div role="alert" className="rounded-xl border border-warn/50 bg-warn/10 p-4">
                <p className="font-medium">{t("voice.rejected")}</p>
                <ul className="mt-2 space-y-2 text-sm">
                  {phase.analysis.quality.issues.map((i) => (
                    <li key={i.code}>
                      <span className="font-medium">{t(`q.${i.code}.message`)}</span> <span className="text-muted">{t(`q.${i.code}.fix`)}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button type="button" onClick={() => setPhase({ name: "ready" })} className={primaryBtn}>
                {t("voice.recordAgain")}
              </button>
            </div>
          )}

          {phase.name === "explain-failed" && (
            <div className="space-y-4">
              {isQueueable(phase.code) ? (
                <p role="status" className="rounded-xl bg-subtle px-4 py-3 text-sm" data-testid="voice-queued">
                  {t("voice.queued")}
                </p>
              ) : (
                <ErrorNote
                  message={t(`err.${phase.code}`)}
                  testId="voice-error"
                  onRetry={() => {
                    const s = profile.voiceSessions.find((x) => x.id === phase.sessionId);
                    if (s) void explain(s, profile.id);
                  }}
                />
              )}
              <p className="text-sm text-muted">{t("voice.keepWithout")}</p>
              <button type="button" onClick={() => onComplete(phase.sessionId)} className={secondaryBtn} data-testid="show-measurements">
                {t("voice.showMeasurements")}
              </button>
            </div>
          )}

          {phase.name === "mic-error" && (
            <div className="space-y-4">
              <ErrorNote message={phase.code === "analysis" ? t("voice.analysisFailed") : t(`err.${phase.code}`)} testId="mic-error" />
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => setPhase({ name: "ready" })} className={primaryBtn}>
                  {t("common.retry")}
                </button>
                <button type="button" onClick={() => void trySample()} className={secondaryBtn}>
                  <SparkIcon size={17} /> {t("voice.trySample")}
                </button>
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </section>
  );
}
