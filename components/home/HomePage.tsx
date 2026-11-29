"use client";

import { motion } from "motion/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { MessageKey } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { RULE_COUNT } from "@/lib/pharm/engine";
import { useActiveProfile, useData } from "@/lib/store/store";
import { detectTrends } from "@/lib/trends";
import { SplitWords } from "../fx/Motion";
import { PortalLink } from "../fx/PortalTransition";
import { Reveal, Tilt } from "../fx/Tilt";
import { NoorLive } from "../noor/NoorLive";
import { CubeIcon, MicIcon, PillIcon, SparkIcon } from "../ui/icons";
import { TrendAlertNote } from "../voice/TrendPanel";

// WebGL loads after the page is interactive and only renders while on screen.
const CapsuleScene = dynamic(() => import("../fx/CapsuleScene"), { ssr: false });

type Icon = (p: { size?: number; className?: string }) => React.ReactElement;
type Tool = { from: string; to: string; tone: string; icon: Icon; title: MessageKey; state: MessageKey; text: MessageKey; bullets: MessageKey[]; cta: MessageKey; href: string; testid: string };

/** The four tools, each a solid colour. All gradients keep white text above 4.5:1. */
const TOOLS: Tool[] = [
  { from: "#7c3aed", to: "#4338ca", tone: "#6d28d9", icon: SparkIcon, title: "h2.t.noorTitle", state: "h2.t.noorState", text: "h2.t.noorText", bullets: ["h2.t.noorB1", "h2.t.noorB2", "h2.t.noorB3"], cta: "h2.t.noorCta", href: "/assistant", testid: "row-noor" },
  { from: "#dc2626", to: "#be185d", tone: "#c81e1e", icon: PillIcon, title: "h2.t.medTitle", state: "h2.t.medState", text: "h2.t.medText", bullets: ["h2.t.medB1", "h2.t.medB2", "h2.t.medB3"], cta: "h2.t.medCta", href: "/medicines", testid: "row-medicines" },
  { from: "#1d4ed8", to: "#0e7490", tone: "#1d4ed8", icon: CubeIcon, title: "h2.t.labTitle", state: "h2.t.labState", text: "h2.t.labText", bullets: ["h2.t.labB1", "h2.t.labB2", "h2.t.labB3"], cta: "h2.t.labCta", href: "/lab", testid: "row-lab" },
  { from: "#c2410c", to: "#9a3412", tone: "#b13a0a", icon: MicIcon, title: "h2.t.voiceTitle", state: "h2.t.voiceState", text: "h2.t.voiceText", bullets: ["h2.t.voiceB1", "h2.t.voiceB2", "h2.t.voiceB3"], cta: "h2.t.voiceCta", href: "/voice", testid: "row-voice" },
];

function useOnScreen<T extends Element>() {
  const ref = useRef<T>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setOn(!!e?.isIntersecting), { rootMargin: "100px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, on] as const;
}

function Hero() {
  const { t } = useI18n();
  const [ref, onScreen] = useOnScreen<HTMLElement>();
  const [webgl, setWebgl] = useState(false);
  useEffect(() => {
    // Start WebGL after first paint so the headline appears instantly.
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(() => setWebgl(true), { timeout: 900 });
      return () => window.cancelIdleCallback(id);
    }
    const id = setTimeout(() => setWebgl(true), 300);
    return () => clearTimeout(id);
  }, []);
  return (
    <section ref={ref} className="hero-vivid hero-grain relative mt-2 overflow-hidden rounded-[40px] text-white" aria-labelledby="hero-title">
      <span className="blob blob-a" />
      <span className="blob blob-b" />
      <span className="blob blob-c" />
      <span className="blob blob-d" />
      {webgl && (
        <motion.div className="absolute inset-0 z-0" aria-hidden="true" initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1.1, ease: [0.2, 0.8, 0.2, 1] }}>
          <CapsuleScene active={onScreen} />
        </motion.div>
      )}
      <div className="pointer-events-none relative z-10 grid min-h-[720px] items-start gap-6 p-7 sm:p-12 lg:min-h-[640px] lg:grid-cols-[1fr_1.1fr] lg:items-center">
        <div className="pointer-events-auto relative z-10">
          <motion.p
            className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-1.5 text-sm font-medium"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 160, damping: 18 }}
          >
            <span className="relative flex h-2 w-2">
              <span className="ring-pulse absolute inset-0 rounded-full bg-white" />
              <span className="relative h-2 w-2 rounded-full bg-white" />
            </span>
            {t("hero.badge")}
          </motion.p>
          <h1 id="hero-title" className="display plain mt-6 text-[4.2rem] leading-[0.9] sm:text-[7rem]">
            <SplitWords text={t("h2.title")} delay={0.1} />
          </h1>
          <motion.p className="mt-6 max-w-lg text-lg leading-relaxed text-white/85 sm:text-xl" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35, type: "spring", stiffness: 120, damping: 20 }}>
            {t("h2.sub")}
          </motion.p>
          <motion.div className="mt-8 flex flex-wrap gap-3" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5, type: "spring", stiffness: 120, damping: 20 }}>
            <PortalLink href="/assistant" tone="#7c3aed" className="inline-flex min-h-12 items-center rounded-full bg-white px-6 font-semibold text-[#3b0764] shadow-[0_14px_30px_-12px_rgb(0_0_0/0.5)] transition-transform hover:-translate-y-0.5 active:translate-y-0.5">
              {t("hero.cta.noor")}
            </PortalLink>
            <PortalLink href="/lab" tone="#1d4ed8" className="inline-flex min-h-12 items-center rounded-full border border-white/40 bg-white/10 px-6 font-semibold text-white transition-transform hover:-translate-y-0.5 active:translate-y-0.5">
              {t("hero.cta.lab")}
            </PortalLink>
          </motion.div>
          <p className="mt-6 hidden text-sm text-white/60 lg:block">{t("hero.hint")}</p>
        </div>
      </div>
    </section>
  );
}

export function HomePage() {
  const { t } = useI18n();
  const profile = useActiveProfile();
  const { settings } = useData();
  const alerts = settings.trendAlerts ? detectTrends(profile.voiceSessions) : [];
  const params = { rules: String(RULE_COUNT) };

  return (
    <div className="mx-auto w-full max-w-7xl px-3 pb-16 sm:px-6">
      {alerts.length > 0 && (
        <div className="mx-auto mb-4 max-w-3xl">
          <TrendAlertNote alerts={alerts} />
        </div>
      )}

      <Hero />

      <Reveal className="mt-16">
        <h2 className="display text-[2.4rem] sm:text-[3.4rem]">{t("h2.tools")}</h2>
        <div className="spectrum mt-4 w-24" aria-hidden="true" />
      </Reveal>

      <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {TOOLS.map((tool, i) => (
          <motion.li
            key={tool.href}
            initial={{ opacity: 0, y: 80, rotateX: 30 }}
            whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
            viewport={{ once: true, margin: "-40px" }}
            transition={{ delay: i * 0.08, type: "spring", stiffness: 110, damping: 16 }}
            style={{ transformPerspective: 1000 }}
          >
            <Tilt className="h-full rounded-[28px]" max={12}>
              <PortalLink
                href={tool.href}
                tone={tool.from}
                data-testid={tool.testid}
                className="tool-card group preserve-3d relative flex h-full min-h-[380px] flex-col overflow-hidden rounded-[28px] p-6"
                style={{ "--from": tool.from, "--to": tool.to, "--tone": tool.tone } as React.CSSProperties}
              >
                <span className="sheen pointer-events-none absolute inset-0" aria-hidden="true" />
                <span className="depth-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/20 shadow-[0_14px_28px_-10px_rgb(0_0_0/0.45)] ring-1 ring-white/30">
                  <tool.icon size={26} />
                </span>
                <span className="depth-2 mt-6 font-serif text-[2rem] leading-tight">{t(tool.title)}</span>
                <span className="depth-1 mt-1 text-sm font-semibold text-white/90">{t(tool.state, params)}</span>
                <span className="depth-1 mt-3 text-sm leading-relaxed text-white/85">{t(tool.text, params)}</span>
                <ul className="depth-1 mt-4 space-y-1.5 text-sm">
                  {tool.bullets.map((b) => (
                    <li key={b} className="flex gap-2">
                      <span className="mt-[0.45rem] h-1.5 w-1.5 shrink-0 rounded-full bg-white" />
                      {t(b)}
                    </li>
                  ))}
                </ul>
                <span className="depth-2 mt-auto inline-flex w-fit items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold" style={{ color: tool.to }}>
                  {t(tool.cta)} <span className="inline-block transition-transform group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1">→</span>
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
      <Link href="/evidence" className="sr-only">
        {t("nav.evidence")}
      </Link>
    </div>
  );
}
