"use client";

import { motion } from "motion/react";
import Link from "next/link";
import type { MessageKey } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { RULE_COUNT } from "@/lib/pharm/engine";
import { useActiveProfile, useData } from "@/lib/store/store";
import { detectTrends } from "@/lib/trends";
import { NoorLive } from "../noor/NoorLive";
import { CubeIcon, MicIcon, PillIcon, SparkIcon } from "../ui/icons";
import { TrendAlertNote } from "../voice/TrendPanel";

type Icon = (p: { size?: number; className?: string }) => React.ReactElement;
type Tool = { tone: string; icon: Icon; title: MessageKey; state: MessageKey; text: MessageKey; bullets: MessageKey[]; cta: MessageKey; href: string; testid: string };

/** The four tools, each with its own colour. */
const TOOLS: Tool[] = [
  { tone: "var(--tone-purple)", icon: SparkIcon, title: "h2.t.noorTitle", state: "h2.t.noorState", text: "h2.t.noorText", bullets: ["h2.t.noorB1", "h2.t.noorB2", "h2.t.noorB3"], cta: "h2.t.noorCta", href: "/assistant", testid: "row-noor" },
  { tone: "var(--tone-red)", icon: PillIcon, title: "h2.t.medTitle", state: "h2.t.medState", text: "h2.t.medText", bullets: ["h2.t.medB1", "h2.t.medB2", "h2.t.medB3"], cta: "h2.t.medCta", href: "/medicines", testid: "row-medicines" },
  { tone: "var(--tone-blue)", icon: CubeIcon, title: "h2.t.labTitle", state: "h2.t.labState", text: "h2.t.labText", bullets: ["h2.t.labB1", "h2.t.labB2", "h2.t.labB3"], cta: "h2.t.labCta", href: "/lab", testid: "row-lab" },
  { tone: "var(--tone-orange)", icon: MicIcon, title: "h2.t.voiceTitle", state: "h2.t.voiceState", text: "h2.t.voiceText", bullets: ["h2.t.voiceB1", "h2.t.voiceB2", "h2.t.voiceB3"], cta: "h2.t.voiceCta", href: "/voice", testid: "row-voice" },
];

export function HomePage() {
  const { t } = useI18n();
  const profile = useActiveProfile();
  const { settings } = useData();
  const alerts = settings.trendAlerts ? detectTrends(profile.voiceSessions) : [];
  const params = { rules: String(RULE_COUNT) };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6">
      {alerts.length > 0 && (
        <div className="mx-auto mt-2 max-w-3xl">
          <TrendAlertNote alerts={alerts} />
        </div>
      )}

      <header className="max-w-3xl pt-8 sm:pt-12">
        <h1 className="display text-[3.6rem] sm:text-[5.6rem]">{t("h2.title")}</h1>
        <div className="spectrum mt-4 w-28" aria-hidden="true" />
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted sm:text-xl">{t("h2.sub")}</p>
      </header>

      <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {TOOLS.map((tool, i) => (
          <motion.li key={tool.href} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07, type: "spring", stiffness: 220, damping: 26 }}>
            <Link href={tool.href} data-testid={tool.testid} className="tone-card group flex h-full flex-col rounded-[26px] p-6 hover:-translate-y-1" style={{ "--tone": tool.tone } as React.CSSProperties}>
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl tone-ink" style={{ background: "color-mix(in srgb, var(--tone) 12%, transparent)" }}>
                <tool.icon size={20} />
              </span>
              <span className="mt-5 font-serif text-[1.75rem] leading-tight">{t(tool.title)}</span>
              <span className="mt-1 text-sm font-semibold tone-ink">{t(tool.state, params)}</span>
              <span className="mt-3 text-sm leading-relaxed text-muted">{t(tool.text, params)}</span>
              <ul className="mt-4 space-y-1.5 text-sm">
                {tool.bullets.map((b) => (
                  <li key={b} className="flex gap-2">
                    <span className="mt-[0.45rem] h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: "var(--tone)" }} />
                    {t(b)}
                  </li>
                ))}
              </ul>
              <span className="mt-auto pt-6 text-sm font-semibold tone-ink">
                {t(tool.cta)} <span className="inline-block transition-transform group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1">→</span>
              </span>
            </Link>
          </motion.li>
        ))}
      </ul>

      <section className="mt-20 pt-4" aria-label={t("h2.noorSection")}>
        <NoorLive variant="hero" />
      </section>
    </div>
  );
}
