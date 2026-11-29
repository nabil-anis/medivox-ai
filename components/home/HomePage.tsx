"use client";

import Link from "next/link";
import type { MessageKey } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useActiveProfile, useData } from "@/lib/store/store";
import { detectTrends } from "@/lib/trends";
import { highestSeverity, SeverityBadge } from "../medicines/MedicineResultCard";
import { NoorLive } from "../noor/NoorLive";
import { ArrowIcon } from "../ui/icons";
import { TrendAlertNote } from "../voice/TrendPanel";

const ROWS: { href: string; n: string; title: MessageKey; text: MessageKey; testid: string }[] = [
  { href: "/medicines", n: "01", title: "home.row.med.title", text: "home.row.med.text", testid: "row-medicines" },
  { href: "/voice", n: "02", title: "home.row.voice.title", text: "home.row.voice.text", testid: "row-voice" },
  { href: "/how-it-works", n: "03", title: "home.row.how.title", text: "home.row.how.text", testid: "row-how" },
];

export function HomePage() {
  const { t } = useI18n();
  const profile = useActiveProfile();
  const last = profile.checks.find((c) => c.result);
  const top = last?.result ? highestSeverity(last.result.pairs) : "none";
  const { settings } = useData();
  const alerts = settings.trendAlerts ? detectTrends(profile.voiceSessions) : [];

  return (
    <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
      {alerts.length > 0 && (
        <div className="mx-auto mt-6 max-w-3xl">
          <TrendAlertNote alerts={alerts} />
        </div>
      )}
      <div className="pb-20 pt-12 sm:pt-20">
        <NoorLive variant="hero" />
      </div>

      <section className="border-t border-border py-16" aria-labelledby="more-title">
        <h2 id="more-title" className="eyebrow">
          {t("home.more")}
        </h2>
        <ul className="mt-6">
          {ROWS.map((r) => (
            <li key={r.href}>
              <Link
                href={r.href}
                className="group grid grid-cols-[3rem_1fr_auto] items-center gap-4 border-b border-border py-7 transition-colors sm:grid-cols-[5rem_1fr_1.2fr_auto] sm:gap-8"
                data-testid={r.testid}
              >
                <span className="latin text-sm font-medium tabular-nums text-muted">{r.n}</span>
                <span className="text-2xl font-semibold tracking-tight transition-transform duration-300 group-hover:translate-x-1 rtl:group-hover:-translate-x-1 sm:text-[2rem]">{t(r.title)}</span>
                <span className="col-span-3 col-start-2 row-start-2 text-[0.95rem] leading-relaxed text-muted sm:col-span-1 sm:col-start-3 sm:row-start-1">{t(r.text)}</span>
                <span className="col-start-3 row-start-1 flex h-11 w-11 items-center justify-center rounded-full border border-border transition-colors group-hover:border-accent group-hover:bg-accent group-hover:text-on-accent sm:col-start-4">
                  <ArrowIcon size={18} className="rtl:rotate-180" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
        {last?.result && (
          <Link href="/medicines" className="mt-8 inline-flex min-h-11 flex-wrap items-center gap-3 text-sm text-muted hover:text-text">
            <span>{t("home.last")}:</span>
            <span className="latin font-medium text-text">{last.medicines.map((m) => m.input).join(" + ")}</span>
            {top !== "none" && <SeverityBadge severity={top} label={t(`res.sev.${top}`)} />}
          </Link>
        )}
      </section>
    </div>
  );
}
