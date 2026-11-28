"use client";

import { useState } from "react";
import { formatDate } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useActiveProfile } from "@/lib/store/store";
import { highestSeverity } from "../medicines/MedicineResultCard";
import { LogoMark } from "../ui/Logo";
import { FileIcon } from "../ui/icons";

/** A printable report of the active profile. "Save as PDF" in the print dialog makes the PDF (works offline, and the browser shapes Urdu text correctly). */
export function ReportPage() {
  const { t, lang } = useI18n();
  const p = useActiveProfile();
  const [generatedAt] = useState(() => Date.now());
  const sessions = [...p.voiceSessions].sort((a, b) => b.createdAt - a.createdAt);
  return (
    <div className="min-h-0 flex-1 overflow-y-auto print:overflow-visible">
      <article className="mx-auto w-full max-w-[800px] px-4 py-6 sm:px-6 print:max-w-none print:p-0" data-testid="report">
        <div className="no-print mb-4 flex justify-end">
          <button type="button" onClick={() => window.print()} className="flex min-h-11 items-center gap-2 rounded-xl bg-accent px-5 text-sm font-medium text-on-accent hover:bg-accent-hover">
            <FileIcon size={16} /> {t("report.print")}
          </button>
        </div>
        <header className="flex items-start justify-between gap-4 border-b border-border pb-4">
          <div>
            <h1 className="font-serif text-2xl font-semibold">{t("report.title")}</h1>
            <p className="mt-1">{t("report.for", { name: p.name, age: t(`profile.age.${p.ageGroup}`) })}</p>
            <p className="text-sm text-muted">{t("report.generated", { date: formatDate(lang, generatedAt, true) })}</p>
          </div>
          <LogoMark size={36} />
        </header>

        <section className="mt-5">
          <h2 className="font-serif text-lg font-semibold">{t("report.medicines")}</h2>
          <p className="latin mt-1">{p.medicines.length ? p.medicines.join(", ") : t("report.none")}</p>
        </section>

        <section className="mt-5">
          <h2 className="font-serif text-lg font-semibold">{t("report.checks")}</h2>
          {p.checks.length === 0 ? (
            <p className="mt-1">{t("report.none")}</p>
          ) : (
            <ul className="mt-2 space-y-3">
              {p.checks.map((c) => {
                const top = c.result ? highestSeverity(c.result.pairs) : null;
                return (
                  <li key={c.id} className="break-inside-avoid rounded-xl border border-border p-3">
                    <p className="text-sm text-muted">
                      {formatDate(lang, c.createdAt)} {c.sample && `· ${t("common.sample")}`}
                    </p>
                    <p className="latin font-medium">{c.medicines.map((m) => `${m.input} (${m.ingredients.join(", ")})`).join(" · ")}</p>
                    {c.result ? (
                      <>
                        <p className="mt-1 text-sm">{top === "none" ? t("res.summaryNone", { total: c.result.pairs.length }) : t("res.overall", { level: t(`res.sev.${top ?? "unknown"}`) })}</p>
                        <ul className="mt-1 list-disc ps-5 text-sm">
                          {c.result.pairs.map((pr) => (
                            <li key={pr.pair.join("|")}>
                              <span className="latin">{pr.pair.join(" + ")}</span>: {t(`res.status.${pr.status}`)}
                              {pr.status === "interaction_found" && ` (${t("res.severity", { s: t(`res.sev.${pr.severity}`) })})`}
                            </li>
                          ))}
                        </ul>
                      </>
                    ) : (
                      <p className="mt-1 text-sm">{t("med.pending")}</p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="mt-5">
          <h2 className="font-serif text-lg font-semibold">{t("report.voice")}</h2>
          {sessions.length === 0 ? (
            <p className="mt-1">{t("report.none")}</p>
          ) : (
            <table className="mt-2 w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-border text-start">
                  <th className="py-1.5 text-start font-medium">{t("report.date")}</th>
                  <th className="py-1.5 text-start font-medium">{t("voice.pitch")}</th>
                  <th className="py-1.5 text-start font-medium">{t("voice.jitter")}</th>
                  <th className="py-1.5 text-start font-medium">{t("voice.shimmer")}</th>
                  <th className="py-1.5 text-start font-medium">{t("voice.hnr")}</th>
                </tr>
              </thead>
              <tbody className="latin tabular-nums">
                {sessions.map((s) => (
                  <tr key={s.id} className="border-b border-border/60">
                    <td className="py-1.5">{formatDate(lang, s.createdAt)}</td>
                    <td>{s.features.f0MeanHz.toFixed(1)} Hz</td>
                    <td>{s.features.jitterLocalPct.toFixed(2)} %</td>
                    <td>{s.features.shimmerLocalPct.toFixed(2)} %</td>
                    <td>{s.features.hnrDb.toFixed(1)} dB</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p className="mt-2 text-xs text-muted">{t("voice.reference")}</p>
        </section>

        <footer className="mt-8 border-t border-border pt-3 text-sm text-muted">{t("app.disclaimer")}</footer>
      </article>
    </div>
  );
}
