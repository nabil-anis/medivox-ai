"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatDate } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { VoiceSession } from "@/lib/store/schema";

const METRICS = [
  { key: "jitter", label: "voice.jitter", unit: "%", get: (s: VoiceSession) => s.features.jitterLocalPct },
  { key: "shimmer", label: "voice.shimmer", unit: "%", get: (s: VoiceSession) => s.features.shimmerLocalPct },
  { key: "hnr", label: "voice.hnr", unit: "dB", get: (s: VoiceSession) => s.features.hnrDb },
] as const;

/** Small multiples: one chart per measure over time. Charts keep left-to-right time in both languages. */
export default function TrendCharts({ sessions }: { sessions: VoiceSession[] }) {
  const { t, lang } = useI18n();
  const sorted = [...sessions].sort((a, b) => a.createdAt - b.createdAt).slice(-20);
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {METRICS.map((m) => {
        const data = sorted.map((s) => ({ date: formatDate(lang, s.createdAt), value: Number(m.get(s).toFixed(2)) }));
        const label = t(m.label);
        return (
          <figure key={m.key} className="rounded-xl border border-border bg-bg p-3" data-testid={`trend-chart-${m.key}`}>
            <figcaption className="mb-1 text-xs font-medium text-muted">
              {label} <span className="latin">({m.unit})</span>
            </figcaption>
            <div className="h-36" dir="ltr" role="img" aria-label={`${t("voice.trendChartLabel", { metric: label })}: ${data.map((d) => `${d.date} ${d.value} ${m.unit}`).join(", ")}`}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data} margin={{ top: 6, right: 8, bottom: 0, left: 0 }}>
                  <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: "var(--muted)" }} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={24} />
                  <YAxis tick={{ fontSize: 10, fill: "var(--muted)" }} tickLine={false} axisLine={false} width={40} domain={["auto", "auto"]} />
                  <Tooltip
                    contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 10, fontSize: 12, color: "var(--text)" }}
                    formatter={(v) => [`${v} ${m.unit}`, label]}
                  />
                  <Line type="monotone" dataKey="value" stroke="var(--accent-ink)" strokeWidth={2} dot={{ r: 3, fill: "var(--accent)" }} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </figure>
        );
      })}
    </div>
  );
}
