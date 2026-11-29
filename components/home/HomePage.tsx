"use client";

import { motion } from "motion/react";
import Link from "next/link";
import type { MessageKey } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useActiveProfile, useData } from "@/lib/store/store";
import { detectTrends } from "@/lib/trends";
import { highestSeverity, SeverityBadge } from "../medicines/MedicineResultCard";
import { NoorLive } from "../noor/NoorLive";
import { ArrowIcon, CubeIcon, GlobeIcon, LockIcon, MicIcon, PillIcon, ShieldIcon, SparkIcon } from "../ui/icons";
import { TrendAlertNote } from "../voice/TrendPanel";

type Icon = (p: { size?: number; className?: string }) => React.ReactElement;

const PROOF: { icon: Icon; title: MessageKey; text: MessageKey }[] = [
  { icon: SparkIcon, title: "home.proof.live.title", text: "home.proof.live.text" },
  { icon: ShieldIcon, title: "home.proof.fda.title", text: "home.proof.fda.text" },
  { icon: GlobeIcon, title: "home.proof.lang.title", text: "home.proof.lang.text" },
  { icon: LockIcon, title: "home.proof.private.title", text: "home.proof.private.text" },
];

/* ---------- Feature visuals (decorative, transform/opacity only) ---------- */

function InteractionVisual() {
  return (
    <div className="relative flex h-full min-h-56 items-center justify-center" aria-hidden="true">
      <svg viewBox="0 0 320 180" className="w-full max-w-sm">
        <defs>
          <linearGradient id="hv-a" x1="0" x2="1">
            <stop offset="0" stopColor="#0b6e64" />
            <stop offset="1" stopColor="#14b8a6" />
          </linearGradient>
          <linearGradient id="hv-b" x1="0" x2="1">
            <stop offset="0" stopColor="#4f46e5" />
            <stop offset="1" stopColor="#818cf8" />
          </linearGradient>
        </defs>
        <g className="hv-float-a">
          <rect x="18" y="62" width="104" height="44" rx="22" fill="url(#hv-a)" />
          <rect x="70" y="62" width="52" height="44" rx="22" fill="#fff" opacity="0.92" />
          <rect x="70" y="62" width="8" height="44" fill="#fff" opacity="0.92" />
        </g>
        <path d="M128 84 C 160 40, 170 128, 200 84" fill="none" stroke="var(--danger)" strokeWidth="3" strokeLinecap="round" className="hv-dash" />
        <g className="hv-float-b">
          <rect x="198" y="62" width="104" height="44" rx="22" fill="url(#hv-b)" />
          <rect x="250" y="62" width="52" height="44" rx="22" fill="#fff" opacity="0.92" />
          <rect x="250" y="62" width="8" height="44" fill="#fff" opacity="0.92" />
        </g>
      </svg>
      <span className="glass absolute bottom-6 start-1/2 -translate-x-1/2 rounded-full px-4 py-1.5 text-sm font-semibold text-warn rtl:translate-x-1/2">
        ⚠ Moderate · bleeding risk
      </span>
    </div>
  );
}

function VoiceVisual() {
  return (
    <div className="flex h-full min-h-56 items-center justify-center gap-[6px] px-6" aria-hidden="true">
      {Array.from({ length: 28 }, (_, i) => (
        <span
          key={i}
          className="hv-eq w-[6px] rounded-full bg-gradient-to-t from-accent to-[#818cf8]"
          style={{ height: `${28 + ((i * 41) % 60)}%`, animationDelay: `${(i * 83) % 1000}ms` }}
        />
      ))}
    </div>
  );
}

function CubeVisual() {
  return (
    <div className="flex h-full min-h-56 items-center justify-center" aria-hidden="true">
      <div className="hv-scene h-28 w-28">
        <div className="hv-cube">
          {["front", "back", "right", "left", "top", "bottom"].map((f) => (
            <span key={f} className={`hv-face hv-${f}`} />
          ))}
        </div>
      </div>
    </div>
  );
}

const FEATURES: { href: string; eyebrow: MessageKey; title: MessageKey; text: MessageKey; cta: MessageKey; icon: Icon; visual: () => React.ReactElement; testid: string }[] = [
  { href: "/medicines", eyebrow: "home.f.med.eyebrow", title: "home.f.med.title", text: "home.f.med.text", cta: "home.f.med.cta", icon: PillIcon, visual: InteractionVisual, testid: "row-medicines" },
  { href: "/voice", eyebrow: "home.f.voice.eyebrow", title: "home.f.voice.title", text: "home.f.voice.text", cta: "home.f.voice.cta", icon: MicIcon, visual: VoiceVisual, testid: "row-voice" },
  { href: "/how-it-works", eyebrow: "home.f.how.eyebrow", title: "home.f.how.title", text: "home.f.how.text", cta: "home.f.how.cta", icon: CubeIcon, visual: CubeVisual, testid: "row-how" },
];

export function HomePage() {
  const { t } = useI18n();
  const profile = useActiveProfile();
  const { settings } = useData();
  const alerts = settings.trendAlerts ? detectTrends(profile.voiceSessions) : [];
  const last = profile.checks.find((c) => c.result);
  const top = last?.result ? highestSeverity(last.result.pairs) : "none";

  return (
    <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
      {alerts.length > 0 && (
        <div className="mx-auto mt-2 max-w-3xl">
          <TrendAlertNote alerts={alerts} />
        </div>
      )}

      <div className="pb-16 pt-6 sm:pt-10">
        <NoorLive variant="hero" />
      </div>

      {/* What makes it work, in four facts. */}
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label={t("home.proof.label")}>
        {PROOF.map((p, i) => (
          <motion.li
            key={p.title}
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-40px" }}
            transition={{ delay: i * 0.06, type: "spring", stiffness: 260, damping: 28 }}
            className="glass rounded-3xl p-5"
          >
            <p.icon size={20} className="text-accent-ink" />
            <p className="mt-3 font-semibold tracking-tight">{t(p.title)}</p>
            <p className="mt-1 text-sm leading-relaxed text-muted">{t(p.text)}</p>
          </motion.li>
        ))}
      </ul>

      {/* Three tools, each shown at full width with its own living visual. */}
      <section className="py-20" aria-labelledby="tools-title">
        <h2 id="tools-title" className="display max-w-2xl text-[2rem] sm:text-[2.8rem]">
          {t("home.tools.title")} <span className="text-gradient">{t("home.tools.titleAccent")}</span>
        </h2>
        <ul className="mt-10 space-y-5">
          {FEATURES.map((f, i) => (
            <motion.li key={f.href} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-60px" }} transition={{ type: "spring", stiffness: 200, damping: 26 }}>
              <Link href={f.href} data-testid={f.testid} className={`glass group grid overflow-hidden rounded-[32px] transition-transform duration-500 hover:-translate-y-1 md:grid-cols-2 ${i % 2 ? "md:[&>*:first-child]:order-2" : ""}`}>
                <div className="flex flex-col justify-center p-7 sm:p-10">
                  <p className="eyebrow flex items-center gap-2 text-accent-ink">
                    <f.icon size={15} /> {t(f.eyebrow)}
                  </p>
                  <p className="mt-3 text-[1.7rem] font-semibold leading-tight tracking-tight sm:text-[2.1rem]">{t(f.title)}</p>
                  <p className="mt-3 max-w-md leading-relaxed text-muted">{t(f.text)}</p>
                  <span className="mt-6 inline-flex items-center gap-2 font-semibold text-accent-ink">
                    {t(f.cta)} <ArrowIcon size={18} className="transition-transform group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1" />
                  </span>
                </div>
                <div className="relative border-t border-border bg-subtle md:border-s md:border-t-0">
                  <f.visual />
                </div>
              </Link>
            </motion.li>
          ))}
        </ul>
        {last?.result && (
          <Link href="/medicines" className="glass mt-6 inline-flex min-h-11 flex-wrap items-center gap-3 rounded-full px-5 py-2 text-sm text-muted hover:text-text">
            <span>{t("home.last")}:</span>
            <span className="latin font-medium text-text">{last.medicines.map((m) => m.input).join(" + ")}</span>
            {top !== "none" && <SeverityBadge severity={top} label={t(`res.sev.${top}`)} />}
          </Link>
        )}
      </section>
    </div>
  );
}
