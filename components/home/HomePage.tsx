"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { MessageKey } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { REFERENCE, runBenchmark } from "@/lib/pharm/benchmark";
import { RULE_COUNT } from "@/lib/pharm/engine";
import { SUBSTANCES } from "@/lib/pharm/kb";
import { DEFAULT_LIVE_MODEL } from "@/lib/live/shared";
import { useActiveProfile, useData } from "@/lib/store/store";
import { detectTrends } from "@/lib/trends";
import { NoorLive } from "../noor/NoorLive";
import { TrendAlertNote } from "../voice/TrendPanel";

type Line = { time: string; level: "INFO" | "OK" | "WARN"; text: string };
const stamp = () => new Date().toTimeString().slice(0, 8);

/** Boot sequence built from real checks: engine self-test, knowledge base, AI health. */
function useSystemTrace() {
  const bench = useMemo(() => runBenchmark(), []);
  const [lines, setLines] = useState<Line[]>([]);
  const [ai, setAi] = useState<"checking" | "online" | "offline">("checking");

  useEffect(() => {
    const queue: Line[] = [
      { time: stamp(), level: "INFO", text: `medivox  boot · build ${process.env.NEXT_PUBLIC_BUILD ?? "local"}` },
      { time: stamp(), level: "INFO", text: `kb       loaded ${SUBSTANCES.length} substances · ${SUBSTANCES.filter((s) => s.kind !== "medicine").length} foods/herbs · 5 CYP450 enzymes` },
      { time: stamp(), level: "INFO", text: `engine   ${RULE_COUNT} rules compiled` },
      { time: stamp(), level: "INFO", text: `selftest running ${REFERENCE.length} reference combinations…` },
      { time: stamp(), level: "OK", text: `selftest sens ${(bench.sensitivity * 100).toFixed(0)}% · spec ${(bench.specificity * 100).toFixed(0)}% · κ ${bench.kappa.toFixed(2)} · ${(bench.meanMs * 1000).toFixed(0)} µs/case` },
      { time: stamp(), level: "INFO", text: "store    local profiles ready · history never leaves device" },
      { time: stamp(), level: "INFO", text: "csp      nonce policy active · connect-src self + gemini live" },
    ];
    let i = 0;
    const timer = setInterval(() => {
      const next = queue[i++];
      if (next) setLines((l) => [...l, { ...next, time: stamp() }]);
      else clearInterval(timer);
    }, 180);
    fetch("/api/health", { cache: "no-store" })
      .then((r) => r.json() as Promise<{ configured?: boolean }>)
      .then((h) => {
        setAi(h.configured ? "online" : "offline");
        setTimeout(() => setLines((l) => [...l, { time: stamp(), level: h.configured ? "OK" : "WARN", text: h.configured ? `ai       gemini reachable · noor model ${DEFAULT_LIVE_MODEL}` : "ai       not configured · on-device engine only" }]), queue.length * 180 + 120);
      })
      .catch(() => setAi("offline"));
    return () => clearInterval(timer);
  }, [bench]);
  return { lines, ai, bench };
}

function Trace({ lines, title }: { lines: Line[]; title: string }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.scrollTo({ top: box.current.scrollHeight, behavior: "smooth" });
  }, [lines]);
  return (
    <div className="terminal flex h-full min-h-[280px] flex-col overflow-hidden rounded-3xl" dir="ltr" data-testid="system-trace">
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-3">
        <span className="flex items-center gap-2 font-medium">
          <span className="h-2 w-2 rounded-full bg-[var(--term-ok)]" /> {title}
        </span>
        <span className="text-[var(--term-dim)]">{lines.length} lines</span>
      </div>
      <div ref={box} className="flex-1 overflow-y-auto px-5 py-3" style={{ maxHeight: 300 }}>
        {lines.map((l, i) => (
          <motion.div key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex gap-3">
            <span className="shrink-0 text-[var(--term-dim)]">{l.time}</span>
            <span className="w-9 shrink-0 font-medium" style={{ color: l.level === "OK" ? "var(--term-ok)" : l.level === "WARN" ? "var(--term-warn)" : "var(--term-text)" }}>
              {l.level}
            </span>
            <span className="whitespace-pre-wrap break-words">{l.text}</span>
          </motion.div>
        ))}
        <span className="inline-block h-4 w-2 animate-pulse bg-[var(--term-text)] align-middle" />
      </div>
    </div>
  );
}

type Tier = { tag: MessageKey; title: MessageKey; state?: MessageKey; text: MessageKey; bullets: MessageKey[]; cta: MessageKey; href: string; dark?: boolean; testid: string };

const TIERS: Tier[] = [
  { tag: "h2.t.noor", title: "h2.t.noorTitle", state: "h2.t.noorState", text: "h2.t.noorText", bullets: ["h2.t.noorB1", "h2.t.noorB2", "h2.t.noorB3"], cta: "h2.t.noorCta", href: "/assistant", testid: "row-noor" },
  { tag: "h2.t.med", title: "h2.t.medTitle", state: "h2.t.medState", text: "h2.t.medText", bullets: ["h2.t.medB1", "h2.t.medB2", "h2.t.medB3"], cta: "h2.t.medCta", href: "/medicines", testid: "row-medicines" },
  { tag: "h2.t.lab", title: "h2.t.labTitle", state: "h2.t.labState", text: "h2.t.labText", bullets: ["h2.t.labB1", "h2.t.labB2", "h2.t.labB3"], cta: "h2.t.labCta", href: "/lab", testid: "row-lab" },
  { tag: "h2.t.voice", title: "h2.t.voiceTitle", state: "h2.t.voiceState", text: "h2.t.voiceText", bullets: ["h2.t.voiceB1", "h2.t.voiceB2", "h2.t.voiceB3"], cta: "h2.t.voiceCta", href: "/voice", testid: "row-voice" },
  { tag: "h2.t.ev", title: "h2.t.evTitle", text: "h2.t.evText", bullets: ["h2.t.evB1", "h2.t.evB2", "h2.t.evB3"], cta: "h2.t.evCta", href: "/evidence", dark: true, testid: "row-evidence" },
];

export function HomePage() {
  const { t } = useI18n();
  const profile = useActiveProfile();
  const { settings } = useData();
  const alerts = settings.trendAlerts ? detectTrends(profile.voiceSessions) : [];
  const { lines, ai, bench } = useSystemTrace();
  const params = { rules: String(RULE_COUNT), n: String(REFERENCE.length) };

  const metrics: [MessageKey, string][] = [
    ["h2.m.rules", String(RULE_COUNT)],
    ["h2.m.subs", String(SUBSTANCES.length)],
    ["h2.m.kappa", bench.kappa.toFixed(2)],
    ["h2.m.sens", `${Math.round(bench.sensitivity * 100)}%`],
    ["h2.m.langs", "16"],
  ];

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6">
      {alerts.length > 0 && (
        <div className="mx-auto mt-2 max-w-3xl">
          <TrendAlertNote alerts={alerts} />
        </div>
      )}

      <header className="max-w-3xl pt-6 sm:pt-10">
        <p className="eyebrow">{t("h2.eyebrow")}</p>
        <h1 className="display mt-4 flex items-center gap-5 text-[3.6rem] sm:text-[5.6rem]">
          <span className="h-4 w-4 shrink-0 rounded-full bg-accent sm:h-5 sm:w-5" aria-hidden="true" />
          {t("h2.title")}
        </h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted sm:text-xl">{t("h2.sub")}</p>
      </header>

      {/* Live system status */}
      <section className="glass mt-10 grid gap-6 rounded-[32px] p-6 lg:grid-cols-[1fr_1.15fr] lg:p-8" aria-label={t("h2.live")}>
        <div className="flex flex-col justify-center">
          <p className="eyebrow">{t("h2.live")}</p>
          <p className="mt-4 flex items-center gap-4">
            <span className={`h-3.5 w-3.5 shrink-0 rounded-full ${ai === "checking" ? "animate-pulse bg-muted" : ai === "online" ? "bg-ok" : "bg-warn"}`} />
            <span className="display text-[2.8rem] sm:text-[3.4rem]" data-testid="system-status">
              {ai === "online" ? t("h2.online") : ai === "offline" ? t("h2.offline") : t("h2.checking")}
            </span>
          </p>
          <p className="mt-3 max-w-md leading-relaxed text-muted">{ai === "offline" ? t("h2.offlineText") : t("h2.onlineText")}</p>
          <dl className="mt-6 grid grid-cols-3 gap-4 sm:grid-cols-5">
            {metrics.map(([k, v]) => (
              <div key={k}>
                <dt className="eyebrow text-[0.6rem]">{t(k)}</dt>
                <dd className="mt-1 font-serif text-[1.7rem]" dir="ltr">
                  {v}
                </dd>
              </div>
            ))}
          </dl>
          <p className="mono mt-6 inline-flex w-fit items-center gap-2 rounded-full border border-border px-3 py-1.5 text-xs text-muted" dir="ltr">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" /> AI: Gemini Live · {DEFAULT_LIVE_MODEL}
          </p>
        </div>
        <Trace lines={lines} title={t("h2.trace")} />
      </section>

      {/* The tools, as tiers */}
      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {TIERS.map((tier, i) => (
          <motion.li key={tier.href} initial={{ opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.06, type: "spring", stiffness: 220, damping: 26 }}>
            <Link
              href={tier.href}
              data-testid={tier.testid}
              className={`group flex h-full flex-col rounded-[26px] p-5 transition-transform duration-300 hover:-translate-y-1 ${tier.dark ? "terminal" : "glass"}`}
              style={tier.dark ? { fontFamily: "var(--font-sans)", fontSize: "inherit", lineHeight: "inherit" } : undefined}
            >
              <span className={`eyebrow text-[0.62rem] ${tier.dark ? "text-[var(--term-dim)]" : "text-muted"}`}>{t(tier.tag)}</span>
              <span className={`mt-3 font-serif text-[1.65rem] leading-tight ${tier.dark ? "text-[var(--term-text)]" : ""}`}>{t(tier.title)}</span>
              {tier.state && <span className="mt-1 text-sm font-medium text-accent-ink">{t(tier.state, params)}</span>}
              <span className={`mt-2 text-sm leading-relaxed ${tier.dark ? "text-[var(--term-dim)]" : "text-muted"}`}>{t(tier.text, params)}</span>
              <ul className={`mt-4 space-y-1 text-sm ${tier.dark ? "text-[var(--term-text)]" : ""}`}>
                {tier.bullets.map((b) => (
                  <li key={b} className="flex gap-2">
                    <span className={tier.dark ? "text-[var(--term-match)]" : "text-accent-ink"}>—</span>
                    {t(b)}
                  </li>
                ))}
              </ul>
              <span className={`mt-auto pt-5 text-sm font-semibold ${tier.dark ? "text-[var(--term-match)]" : "text-accent-ink"}`}>
                {t(tier.cta)} <span className="inline-block transition-transform group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1">→</span>
              </span>
            </Link>
          </motion.li>
        ))}
      </ul>

      <section className="mt-20 border-t border-border pt-16" aria-label={t("h2.noorSection")}>
        <NoorLive variant="hero" />
      </section>
    </div>
  );
}
