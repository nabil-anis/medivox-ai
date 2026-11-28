"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { VoiceSession } from "@/lib/store/schema";
import { detectTrends, MIN_SESSIONS, type TrendAlert } from "@/lib/trends";
import { Skeleton } from "../ui/Skeleton";
import { ChartIcon, InfoIcon } from "../ui/icons";

const TrendCharts = dynamic(() => import("./TrendCharts"), { ssr: false, loading: () => <Skeleton className="h-48" /> });

/** Gentle, non-alarming note. Never a diagnosis; always points to a doctor if concerned. */
export function TrendAlertNote({ alerts }: { alerts: TrendAlert[] }) {
  const { t } = useI18n();
  return (
    <div role="status" className="rounded-2xl border border-warn/40 bg-warn/10 p-4" data-testid="trend-alert">
      <p className="flex items-center gap-2 font-medium">
        <InfoIcon size={18} className="text-warn" /> {t("trend.title")}
      </p>
      <ul className="mt-1.5 space-y-1.5 text-sm leading-relaxed">
        {alerts.map((a) => (
          <li key={a.metric}>{t("trend.body", { metric: t(`trend.metric.${a.metric}`), n: a.sessions, days: a.days })}</li>
        ))}
      </ul>
    </div>
  );
}

export function TrendPanel({ sessions, alertsOn }: { sessions: VoiceSession[]; alertsOn: boolean }) {
  const { t } = useI18n();
  const alerts = alertsOn ? detectTrends(sessions) : [];
  return (
    <section aria-labelledby="trends-heading" className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <h2 id="trends-heading" className="flex items-center gap-2 font-serif text-lg font-semibold">
        <ChartIcon className="text-accent-ink" /> {t("voice.trends")}
      </h2>
      {sessions.length < MIN_SESSIONS ? (
        <p className="mt-2 text-sm text-muted">{t("voice.trendsNeedMore", { n: sessions.length })}</p>
      ) : (
        <div className="mt-3 space-y-4">
          {alerts.length > 0 && <TrendAlertNote alerts={alerts} />}
          {!alertsOn && (
            <p className="text-sm text-muted">
              <Link href="/settings" className="underline underline-offset-2">
                {t("trend.off")}
              </Link>
            </p>
          )}
          <TrendCharts sessions={sessions} />
        </div>
      )}
    </section>
  );
}
