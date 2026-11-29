"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import type { PairResult, Severity } from "@/lib/gemini/schemas";
import { formatDate } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { updateProfile } from "@/lib/store/ops";
import type { MedicineCheck } from "@/lib/store/schema";
import { update, useActiveProfile } from "@/lib/store/store";
import { ShareCardButton } from "../share/ShareCardButton";
import { ListenButton } from "../ui/ListenButton";
import { useToast } from "../ui/Toast";
import { AlertIcon, CheckIcon, ChevronDownIcon, ExternalIcon, InfoIcon, PillIcon, PlusIcon, WifiOffIcon } from "../ui/icons";

/** Severity is always shown as words and an icon, never by colour alone. */
const SEVERITY: Record<Severity, { style: string; icon: typeof AlertIcon; rank: number }> = {
  severe: { style: "bg-danger/12 text-danger border-danger/30", icon: AlertIcon, rank: 3 },
  moderate: { style: "bg-warn/12 text-warn border-warn/30", icon: AlertIcon, rank: 2 },
  mild: { style: "bg-ok/12 text-ok border-ok/30", icon: InfoIcon, rank: 1 },
  unknown: { style: "bg-subtle text-muted border-border", icon: InfoIcon, rank: 0 },
};

export function highestSeverity(pairs: PairResult[]): Severity | "none" {
  const found = pairs.filter((p) => p.status === "interaction_found");
  if (!found.length) return "none";
  return found.reduce<Severity>((acc, p) => (SEVERITY[p.severity].rank > SEVERITY[acc].rank ? p.severity : acc), "unknown");
}

export function SeverityBadge({ severity, label }: { severity: Severity; label: string }) {
  const s = SEVERITY[severity];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium ${s.style}`} data-severity={severity}>
      <s.icon size={13} /> {label}
    </span>
  );
}

function Sources({ source }: { source: string }) {
  const parts = source.split("; ").map((s) => {
    const m = /^(.*)\((https?:\/\/[^)]+)\)$/.exec(s.trim());
    return m ? { text: m[1]!.trim(), url: m[2]! } : { text: s, url: null };
  });
  return (
    <ul className="space-y-0.5" lang="en" dir="ltr">
      {parts.map((p, i) => (
        <li key={i}>
          {p.url ? (
            <a href={p.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-8 items-center gap-1 text-accent-ink underline-offset-2 hover:underline">
              {p.text} <ExternalIcon size={12} />
            </a>
          ) : (
            p.text
          )}
        </li>
      ))}
    </ul>
  );
}

function PairCard({ pair }: { pair: PairResult }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(pair.status === "interaction_found" && pair.severity === "severe");
  const found = pair.status === "interaction_found";
  return (
    <div className={`rounded-xl border p-4 ${found ? "border-border bg-bg" : "border-border bg-bg/60"}`} data-testid="pair-card" data-status={pair.status}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="latin font-serif text-[1.05rem] font-semibold capitalize">
          {pair.pair[0]} <span className="text-muted">+</span> {pair.pair[1]}
        </h4>
        {found ? (
          <SeverityBadge severity={pair.severity} label={t("res.severity", { s: t(`res.sev.${pair.severity}`) })} />
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-1 text-xs text-muted">
            <InfoIcon size={13} /> {pair.basis === "ai" ? t("res.aiBasis") : t(`res.status.${pair.status}`)}
          </span>
        )}
      </div>
      {found && <p className="mt-1 text-sm font-medium">{pair.basis === "ai" ? t("res.aiBasis") : t("res.status.interaction_found")}</p>}
      <p className="mt-2 font-serif leading-relaxed" dir="auto">
        {pair.status === "none_found_in_labels" && pair.basis !== "ai" ? t("res.noneText") : pair.explanation}
      </p>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="mt-1 flex min-h-11 items-center gap-1 text-sm text-accent-ink">
        <ChevronDownIcon size={15} className={`transition-transform ${open ? "rotate-180" : ""}`} />
        {open ? t("common.hideDetails") : t("common.details")}
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
            {pair.evidenceQuote && (
              <figure className="mt-1">
                <blockquote className="border-s-[3px] border-accent ps-3 text-sm italic text-text/85" lang="en" dir="ltr">
                  <span className="sr-only">{t("res.quote")} </span>“{pair.evidenceQuote}”
                </blockquote>
                <figcaption className="mt-1 text-xs text-muted">{t("res.quoteEnglish")}</figcaption>
              </figure>
            )}
            <p className="mt-3 text-sm" dir="auto">
              <span className="font-medium">{t("res.advice")} </span>
              {pair.advice}
            </p>
            <div className="mt-2 text-xs text-muted">
              <span className="font-medium">{t("res.source")} </span>
              <Sources source={pair.source} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function MedicineResultCard({ check }: { check: MedicineCheck }) {
  const { t, lang } = useI18n();
  const profile = useActiveProfile();
  const toast = useToast();
  const result = check.result;
  const names = check.medicines.map((m) => m.input);
  const missingFromProfile = names.filter((n) => !profile.medicines.some((m) => m.toLowerCase() === n.toLowerCase()));

  const header = (
    <header className="mb-3">
      <h3 className="flex items-center gap-2 font-serif text-lg font-semibold">
        <PillIcon className="text-accent-ink" /> {t("res.title")}
      </h3>
      <p className="mt-1 text-sm text-muted">
        <span className="latin">{check.medicines.map((m) => `${m.input} (${m.ingredients.join(", ")})`).join(" · ")}</span>
      </p>
      <p className="mt-0.5 text-xs text-muted">
        {formatDate(lang, check.createdAt, true)}
        {check.sample && <span className="ms-2 rounded-full border border-dashed border-accent px-2 py-0.5 text-accent-ink">{t("common.sample")}</span>}
      </p>
    </header>
  );

  if (!result) {
    return (
      <article className="glass rounded-3xl p-5 sm:p-6" aria-label={t("res.title")} data-testid="medicine-result" data-pending={check.pending ? "true" : undefined}>
        {header}
        <p role="status" className="flex items-center gap-2 rounded-xl bg-subtle px-4 py-3 text-sm">
          <WifiOffIcon size={17} className="text-muted" />
          {check.pending ? t("offline.needsInternet") : check.errorCode ? t(`err.${check.errorCode as "unknown"}`) : t("err.unknown")}
        </p>
      </article>
    );
  }

  const found = result.pairs.filter((p) => p.status === "interaction_found").length;
  const top = highestSeverity(result.pairs);
  const summary = found > 0 ? t("res.summaryFound", { found, total: result.pairs.length }) : t("res.summaryNone", { total: result.pairs.length });
  const listenText = [
    summary,
    ...result.pairs.map((p) => `${p.pair[0]} + ${p.pair[1]}. ${p.status === "none_found_in_labels" ? t("res.noneText") : p.explanation} ${p.status === "interaction_found" ? t("res.severity", { s: t(`res.sev.${p.severity}`) }) : ""}`),
    t("res.footer"),
  ].join(" ");

  return (
    <article className="glass rounded-3xl p-5 sm:p-6" aria-label={t("res.title")} data-testid="medicine-result">
      {header}
      {check.sample && <p className="mb-3 rounded-xl border border-dashed border-accent/60 px-3 py-2 text-xs text-accent-ink">{t("res.sampleNote")}</p>}

      {/* Summary first */}
      <div className="rounded-xl bg-subtle p-4">
        <div className="flex flex-wrap items-center gap-2">
          {top === "none" ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2.5 py-1 text-xs font-medium text-muted" data-severity="none">
              <CheckIcon size={13} /> {t("res.status.none_found_in_labels")}
            </span>
          ) : (
            <SeverityBadge severity={top} label={t("res.overall", { level: t(`res.sev.${top}`) })} />
          )}
        </div>
        <p className="mt-2 font-serif text-[1.05rem] leading-relaxed">{summary}</p>
        {top === "severe" && (
          <p className="mt-2 text-sm font-medium" data-testid="severe-support">
            {t("res.severeSupport")}
          </p>
        )}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <ListenButton text={listenText} lang={check.language} />
        <ShareCardButton check={check} />
        {missingFromProfile.length > 0 && !check.sample && (
          <button
            type="button"
            onClick={() => {
              const pid = profile.id;
              update((d) => updateProfile(d, pid, { medicines: [...profile.medicines, ...missingFromProfile].slice(0, 20) }));
              toast.show(t("med.savedToProfile", { name: profile.name }));
            }}
            className="flex min-h-11 items-center gap-1.5 rounded-full border border-border px-3.5 text-sm hover:border-accent"
          >
            <PlusIcon size={15} /> {t("med.saveToProfile", { name: profile.name })}
          </button>
        )}
      </div>

      {result.truncated && <p className="mt-3 text-sm text-warn">{t("res.truncated")}</p>}

      <ul className="mt-4 space-y-3">
        {[...result.pairs]
          .sort((a, b) => (b.status === "interaction_found" ? SEVERITY[b.severity].rank + 10 : 0) - (a.status === "interaction_found" ? SEVERITY[a.severity].rank + 10 : 0))
          .map((p, i) => (
            <motion.li key={p.pair.join("|")} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05, type: "spring", stiffness: 380, damping: 32 }}>
              <PairCard pair={p} />
            </motion.li>
          ))}
      </ul>

      <section className="mt-5" aria-labelledby={`food-${check.id}`}>
        <h4 id={`food-${check.id}`} className="font-serif text-base font-semibold">
          {t("res.foodNotes")}
        </h4>
        {result.foodNotes.length === 0 ? (
          <p className="mt-1 text-sm text-muted">{t("res.foodNone")}</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {result.foodNotes.map((n, i) => (
              <li key={i} className="rounded-xl bg-subtle px-4 py-3 text-sm" data-testid="food-note">
                <p dir="auto">
                  <span className="latin font-medium capitalize">{n.ingredient}: </span>
                  {n.note}
                </p>
                <blockquote className="mt-1.5 border-s-2 border-accent ps-2 text-xs italic text-muted" lang="en" dir="ltr">
                  “{n.evidenceQuote}”
                </blockquote>
                <div className="mt-1 text-xs text-muted">
                  <Sources source={n.source} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <details className="mt-4 text-sm">
        <summary className="min-h-11 cursor-pointer py-2 text-muted hover:text-text">{t("res.labels")}</summary>
        <ul className="mt-1 space-y-1" lang="en" dir="ltr">
          {result.labels.map((l) => (
            <li key={l.ingredient}>
              <span className="font-medium capitalize">{l.ingredient}:</span>{" "}
              {l.found ? (
                <>
                  {l.url ? (
                    <a href={l.url} target="_blank" rel="noopener noreferrer" className="text-accent-ink underline-offset-2 hover:underline">
                      {l.title}
                    </a>
                  ) : (
                    l.title
                  )}{" "}
                  <span className="text-muted">({l.sections.join(", ")})</span>
                </>
              ) : (
                <span className="text-warn">{l.error}</span>
              )}
            </li>
          ))}
        </ul>
      </details>
      <p className="mt-4 rounded-xl border border-border px-4 py-3 text-sm text-muted">{t("res.footer")}</p>
    </article>
  );
}
