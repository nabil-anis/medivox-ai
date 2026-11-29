"use client";

import { motion } from "motion/react";
import type { MessageKey } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { RULE_COUNT } from "@/lib/pharm/engine";
import { useActiveProfile, useData } from "@/lib/store/store";
import { detectTrends } from "@/lib/trends";
import { Hero3D } from "../fx/Hero3D";
import { PortalLink } from "../fx/PortalTransition";
import { Reveal, Tilt } from "../fx/Tilt";
import { NoorLive } from "../noor/NoorLive";
import { CubeIcon, MicIcon, PillIcon, SparkIcon } from "../ui/icons";
import { TrendAlertNote } from "../voice/TrendPanel";

type Icon = (p: { size?: number; className?: string }) => React.ReactElement;
type Tool = {
  tone: string;
  icon: Icon;
  title: MessageKey;
  state: MessageKey;
  text: MessageKey;
  bullets: MessageKey[];
  cta: MessageKey;
  href: string;
  testid: string;
};

/** The four tools, each with its own colour. */
const TOOLS: Tool[] = [
  {
    tone: "var(--tone-purple)",
    icon: SparkIcon,
    title: "h2.t.noorTitle",
    state: "h2.t.noorState",
    text: "h2.t.noorText",
    bullets: ["h2.t.noorB1", "h2.t.noorB2", "h2.t.noorB3"],
    cta: "h2.t.noorCta",
    href: "/assistant",
    testid: "row-noor",
  },
  {
    tone: "var(--tone-red)",
    icon: PillIcon,
    title: "h2.t.medTitle",
    state: "h2.t.medState",
    text: "h2.t.medText",
    bullets: ["h2.t.medB1", "h2.t.medB2", "h2.t.medB3"],
    cta: "h2.t.medCta",
    href: "/medicines",
    testid: "row-medicines",
  },
  {
    tone: "var(--tone-blue)",
    icon: CubeIcon,
    title: "h2.t.labTitle",
    state: "h2.t.labState",
    text: "h2.t.labText",
    bullets: ["h2.t.labB1", "h2.t.labB2", "h2.t.labB3"],
    cta: "h2.t.labCta",
    href: "/lab",
    testid: "row-lab",
  },
  {
    tone: "var(--tone-orange)",
    icon: MicIcon,
    title: "h2.t.voiceTitle",
    state: "h2.t.voiceState",
    text: "h2.t.voiceText",
    bullets: ["h2.t.voiceB1", "h2.t.voiceB2", "h2.t.voiceB3"],
    cta: "h2.t.voiceCta",
    href: "/voice",
    testid: "row-voice",
  },
];

export function HomePage() {
  const { t } = useI18n();
  const profile = useActiveProfile();
  const { settings } = useData();
  const alerts = settings.trendAlerts
    ? detectTrends(profile.voiceSessions)
    : [];
  const params = { rules: String(RULE_COUNT) };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6">
      {alerts.length > 0 && (
        <div className="mx-auto mt-2 max-w-3xl">
          <TrendAlertNote alerts={alerts} />
        </div>
      )}

      <header className="relative grid items-center gap-4 pt-4 sm:pt-8 lg:grid-cols-[1.05fr_1fr]">
        <div className="relative z-10">
          <motion.h1
            className="display text-[4rem] sm:text-[6.4rem]"
            initial={{ opacity: 0, y: 40, rotateX: 40 }}
            animate={{ opacity: 1, y: 0, rotateX: 0 }}
            transition={{ type: "spring", stiffness: 90, damping: 16 }}
            style={{ transformPerspective: 900, transformOrigin: "50% 100%" }}
          >
            {t("h2.title")}
          </motion.h1>
          <motion.div
            className="spectrum mt-5 w-32 origin-left rtl:origin-right"
            aria-hidden="true"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{
              delay: 0.35,
              duration: 0.8,
              ease: [0.2, 0.8, 0.2, 1],
            }}
          />
          <motion.p
            className="mt-6 max-w-xl text-lg leading-relaxed text-muted sm:text-xl"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              delay: 0.25,
              type: "spring",
              stiffness: 120,
              damping: 20,
            }}
          >
            {t("h2.sub")}
          </motion.p>
        </div>
        <Hero3D className="h-[300px] sm:h-[420px]" />
      </header>

      <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {TOOLS.map((tool, i) => (
          <motion.li
            key={tool.href}
            initial={{
              opacity: 0,
              y: 60,
              rotateX: 25,
              rotateZ: i % 2 ? 2 : -2,
            }}
            animate={{ opacity: 1, y: 0, rotateX: 0, rotateZ: 0 }}
            transition={{
              delay: 0.3 + i * 0.09,
              type: "spring",
              stiffness: 110,
              damping: 16,
            }}
            style={{ transformPerspective: 1000 }}
          >
            <Tilt className="h-full rounded-[26px]">
              <PortalLink
                href={tool.href}
                tone={tool.tone}
                data-testid={tool.testid}
                className="tone-card group preserve-3d flex h-full flex-col rounded-[26px] p-6"
                style={{ "--tone": tool.tone } as React.CSSProperties}
              >
                <span
                  className="depth-3 flex h-12 w-12 items-center justify-center rounded-2xl tone-ink shadow-[0_14px_28px_-14px_var(--tone)]"
                  style={{
                    background:
                      "color-mix(in srgb, var(--tone) 14%, var(--card))",
                  }}
                >
                  <tool.icon size={22} />
                </span>
                <span className="depth-2 mt-5 font-serif text-[1.8rem] leading-tight">
                  {t(tool.title)}
                </span>
                <span className="depth-1 mt-1 text-sm font-semibold tone-ink">
                  {t(tool.state, params)}
                </span>
                <span className="mt-3 text-sm leading-relaxed text-muted">
                  {t(tool.text, params)}
                </span>
                <ul className="mt-4 space-y-1.5 text-sm">
                  {tool.bullets.map((b) => (
                    <li key={b} className="flex gap-2">
                      <span
                        className="mt-[0.45rem] h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ background: "var(--tone)" }}
                      />
                      {t(b)}
                    </li>
                  ))}
                </ul>
                <span className="depth-2 mt-auto pt-6 text-sm font-semibold tone-ink">
                  {t(tool.cta)}{" "}
                  <span className="inline-block transition-transform group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1">
                    →
                  </span>
                </span>
              </PortalLink>
            </Tilt>
          </motion.li>
        ))}
      </ul>

      <Reveal className="mt-24 pt-4">
        <section aria-label={t("h2.noorSection")}>
          <NoorLive variant="hero" />
        </section>
      </Reveal>
    </div>
  );
}
