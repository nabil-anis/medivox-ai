"use client";

import { useState } from "react";
import { REFERENCE_VALUES } from "@/lib/audio/analyze";
import { formatDate } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { VoiceSession } from "@/lib/store/schema";
import { ListenButton } from "../ui/ListenButton";
import { Markdown } from "../ui/Markdown";
import { AlertIcon, CheckIcon, InfoIcon, MicIcon } from "../ui/icons";
import { SpectrumChart } from "./SpectrumChart";

const QUALITY = {
  good: { style: "bg-ok/15 text-ok", icon: CheckIcon },
  fair: { style: "bg-warn/15 text-warn", icon: InfoIcon },
  poor: { style: "bg-danger/10 text-danger", icon: AlertIcon },
} as const;

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-border bg-bg px-3 py-2.5">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="latin mt-0.5 text-[1.05rem] font-semibold tabular-nums" dir="ltr">
        {value}
      </dd>
      {hint && <dd className="mt-0.5 text-xs text-muted">{hint}</dd>}
    </div>
  );
}

/** Summary first; measurements and the spectrum on demand (progressive disclosure). */
export function VoiceResultCard({ session, defaultOpen = false }: { session: VoiceSession; defaultOpen?: boolean }) {
  const { t, lang } = useI18n();
  const [open, setOpen] = useState(defaultOpen || !session.result);
  const f = session.features;
  const result = session.result;
  const q = QUALITY[session.quality];
  const listenText = result
    ? [result.summary, ...result.observations.map((o) => `${o.feature}: ${o.value}. ${o.meaning}`), ...result.suggestedNextSteps, result.disclaimer].join(" ")
    : "";

  return (
    <article className="rounded-2xl border border-border bg-card p-5 shadow-soft sm:p-6" aria-label={t("voice.resultTitle")} data-testid="voice-result">
      <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-serif text-lg font-semibold">
          <MicIcon className="text-accent-ink" /> {t("voice.resultTitle")}
        </h3>
        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${q.style}`} data-testid="quality-badge">
          <q.icon size={13} /> {t("voice.quality", { q: t(`voice.quality.${session.quality}`) })}
        </span>
      </header>
      <p className="mb-3 text-xs text-muted">
        {formatDate(lang, session.createdAt, true)}
        {session.sample && <span className="ms-2 rounded-full border border-dashed border-accent px-2 py-0.5 text-accent-ink">{t("common.sample")}</span>}
      </p>

      {result ? (
        <div className="mb-4" dir="auto">
          <Markdown>{result.summary}</Markdown>
        </div>
      ) : (
        <p className="mb-4 rounded-xl bg-subtle px-4 py-3 text-sm" role="status">
          {session.pending ? t("voice.pendingExplain") : t("voice.measurementsOnly")}
        </p>
      )}

      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Stat label={t("voice.pitch")} value={`${f.f0MeanHz.toFixed(1)} Hz`} hint={t("voice.pitchVar", { sd: f.f0SdHz.toFixed(1) })} />
        <Stat label={t("voice.jitter")} value={`${f.jitterLocalPct.toFixed(2)} %`} hint={t("voice.roughGuide", { v: REFERENCE_VALUES.jitterLocalPct })} />
        <Stat label={t("voice.shimmer")} value={`${f.shimmerLocalPct.toFixed(2)} %`} hint={t("voice.roughGuide", { v: REFERENCE_VALUES.shimmerLocalPct })} />
        {open && (
          <>
            <Stat label={t("voice.hnr")} value={`${f.hnrDb.toFixed(1)} dB`} hint={t("voice.hnrHint")} />
            <Stat label={t("voice.loudness")} value={`${f.rmsDbfs.toFixed(1)} dBFS`} hint={t("voice.peak", { db: f.peakDbfs.toFixed(1) })} />
            <Stat label={t("voice.duration")} value={`${f.durationSec.toFixed(1)} s`} hint={t("voice.voiced", { s: f.voicedDurationSec.toFixed(1) })} />
          </>
        )}
      </dl>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {result && <ListenButton text={listenText} lang={session.language} />}
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="min-h-11 rounded-full px-3 text-sm text-accent-ink underline-offset-2 hover:underline">
          {open ? t("common.hideDetails") : t("common.details")}
        </button>
      </div>

      {open && (
        <div className="mt-3">
          <p className="text-xs text-muted">{t("voice.reference")}</p>
          {session.spectrum && session.spectrum.freqs.length > 0 && (
            <div className="mt-4">
              <SpectrumChart spectrum={session.spectrum} />
            </div>
          )}
          {result && (
            <>
              <h4 className="mt-5 font-serif text-base font-semibold">{t("voice.meaning")}</h4>
              <ul className="mt-2 space-y-2.5">
                {result.observations.map((o) => (
                  <li key={o.feature} className="rounded-xl bg-subtle px-4 py-3">
                    <p className="text-sm font-medium">
                      <span lang="en">{o.feature}</span>: <span className="latin tabular-nums text-muted">{o.value}</span>
                    </p>
                    <p className="mt-1 font-serif leading-relaxed" dir="auto">
                      {o.meaning}
                    </p>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}

      {result && (
        <>
          <h4 className="mt-5 font-serif text-base font-semibold">{t("voice.nextSteps")}</h4>
          <ul className="mt-2 list-disc space-y-1 ps-5 font-serif leading-relaxed" dir="auto">
            {result.suggestedNextSteps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
          <p className="mt-4 rounded-xl border border-border px-4 py-3 text-sm text-muted" dir="auto">
            {result.disclaimer}
          </p>
        </>
      )}
    </article>
  );
}
