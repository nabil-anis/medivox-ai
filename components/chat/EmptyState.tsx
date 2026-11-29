"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { formatDate, type MessageKey } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useActiveProfile, useData } from "@/lib/store/store";
import { detectTrends } from "@/lib/trends";
import { highestSeverity, SeverityBadge } from "../medicines/MedicineResultCard";
import { useReducedMotion } from "../three/hooks";
import { TrendAlertNote } from "../voice/TrendPanel";
import { CubeIcon, MicIcon, NextIcon, PillIcon, ShieldIcon, SparkIcon } from "../ui/icons";

const ROTATING: MessageKey[] = ["home.rotate1", "home.rotate2", "home.rotate3"];

/** A light glare that follows the pointer across a tile (transform only). */
function useGlare() {
  const tile = useRef<HTMLElement>(null);
  const glare = useRef<HTMLSpanElement>(null);
  const onPointerMove = (e: React.PointerEvent) => {
    const el = tile.current;
    const g = glare.current;
    if (!el || !g) return;
    const r = el.getBoundingClientRect();
    g.style.transform = `translate(${e.clientX - r.left - 160}px, ${e.clientY - r.top - 160}px)`;
    g.style.opacity = "1";
  };
  const onPointerLeave = () => {
    if (glare.current) glare.current.style.opacity = "0";
  };
  return { tile, glare, onPointerMove, onPointerLeave };
}

function Glare({ glareRef }: { glareRef: React.RefObject<HTMLSpanElement | null> }) {
  return (
    <span
      ref={glareRef}
      aria-hidden="true"
      className="pointer-events-none absolute start-0 top-0 h-80 w-80 rounded-full opacity-0 transition-opacity duration-300"
      style={{ background: "radial-gradient(closest-side, rgb(255 255 255 / 0.35), transparent)" }}
    />
  );
}

function Tile({
  className = "",
  delay,
  onClick,
  href,
  label,
  children,
}: {
  className?: string;
  delay: number;
  onClick?: () => void;
  href?: string;
  label: string;
  children: React.ReactNode;
}) {
  const { tile, glare, onPointerMove, onPointerLeave } = useGlare();
  const cls = `glass tile vc-rise group relative isolate flex overflow-hidden rounded-[28px] p-5 text-start ${className}`;
  const inner = (
    <>
      <Glare glareRef={glare} />
      {children}
    </>
  );
  return href ? (
    <Link ref={tile as React.RefObject<HTMLAnchorElement>} href={href} aria-label={label} className={cls} style={{ animationDelay: `${delay}ms` }} onPointerMove={onPointerMove} onPointerLeave={onPointerLeave}>
      {inner}
    </Link>
  ) : (
    <button ref={tile as React.RefObject<HTMLButtonElement>} type="button" onClick={onClick} aria-label={label} className={cls} style={{ animationDelay: `${delay}ms` }} onPointerMove={onPointerMove} onPointerLeave={onPointerLeave}>
      {inner}
    </button>
  );
}

/* ---------- Living previews (decorative, transform/opacity only) ---------- */

function NoorOrb() {
  return (
    <div className="relative mx-auto my-2 h-36 w-36 sm:h-44 sm:w-44" aria-hidden="true">
      <span className="orb-ring absolute inset-0 rounded-full" />
      <span className="orb-ring absolute inset-3 rounded-full [animation-delay:-1.2s]" />
      <span className="orb-core absolute inset-7 rounded-full" />
      <span className="absolute inset-7 flex items-center justify-center text-white">
        <MicIcon size={34} />
      </span>
    </div>
  );
}

function LanguageMarquee() {
  const words = ["اردو", "Roman Urdu", "English", "العربية", "پنجابی", "فارسی", "Türkçe", "हिन्दी"];
  return (
    <div className="relative mt-3 overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_12%,#000_88%,transparent)]" aria-hidden="true">
      <div className="marquee flex w-max gap-2" dir="ltr">
        {[...words, ...words].map((w, i) => (
          <span key={i} className="rounded-full border border-border bg-subtle px-3 py-1 text-xs">
            {w}
          </span>
        ))}
      </div>
    </div>
  );
}

function PillsPreview() {
  return (
    <svg viewBox="0 0 220 70" className="mt-2 h-16 w-full" aria-hidden="true">
      <defs>
        <linearGradient id="pa" x1="0" x2="1">
          <stop offset="0" stopColor="#3B54E6" />
          <stop offset="1" stopColor="#7C8CFF" />
        </linearGradient>
        <linearGradient id="pb" x1="0" x2="1">
          <stop offset="0" stopColor="#F5B94A" />
          <stop offset="1" stopColor="#E86A6A" />
        </linearGradient>
      </defs>
      <g className="float-a">
        <rect x="10" y="22" width="58" height="26" rx="13" fill="url(#pa)" />
        <rect x="10" y="22" width="29" height="26" rx="13" fill="#fff" opacity="0.85" />
      </g>
      <line x1="74" y1="35" x2="146" y2="35" stroke="var(--accent-2)" strokeWidth="3" strokeLinecap="round" className="dash-flow" />
      <g className="float-b">
        <rect x="152" y="22" width="58" height="26" rx="13" fill="url(#pb)" />
        <rect x="181" y="22" width="29" height="26" rx="13" fill="#fff" opacity="0.85" />
      </g>
    </svg>
  );
}

function WavePreview() {
  return (
    <div className="mt-3 flex h-14 items-center gap-[5px]" aria-hidden="true">
      {Array.from({ length: 18 }, (_, i) => (
        <span key={i} className="eq-bar w-[5px] flex-1 rounded-full bg-gradient-to-t from-accent to-accent-2" style={{ animationDelay: `${(i * 97) % 900}ms`, height: `${30 + ((i * 37) % 70)}%` }} />
      ))}
    </div>
  );
}

function CubePreview() {
  return (
    <div className="cube-scene mx-auto mt-3 h-16 w-16" aria-hidden="true">
      <div className="cube">
        {["front", "back", "right", "left", "top", "bottom"].map((f) => (
          <span key={f} className={`cube-face cube-${f}`} />
        ))}
      </div>
    </div>
  );
}

export function EmptyState({ onVoice, onMedicines, onHowItWorks }: { onVoice: () => void; onMedicines: () => void; onHowItWorks: () => void }) {
  const { t, lang } = useI18n();
  const profile = useActiveProfile();
  const { settings } = useData();
  const reduced = useReducedMotion();
  const [word, setWord] = useState(0);
  const alerts = settings.trendAlerts ? detectTrends(profile.voiceSessions) : [];
  const lastCheck = profile.checks.find((c) => c.result);
  const lastVoice = [...profile.voiceSessions].sort((a, b) => b.createdAt - a.createdAt)[0];

  useEffect(() => {
    if (reduced) return;
    const id = setInterval(() => setWord((w) => (w + 1) % ROTATING.length), 2800);
    return () => clearInterval(id);
  }, [reduced]);

  return (
    <section className="pt-[3vh]" aria-labelledby="greeting">
      {/* Hero */}
      <div className="text-center">
        <span className="glass inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium text-muted">
          <ShieldIcon size={14} className="text-ok" /> {t("home.private")}
          {profile.name && <span className="text-text/70">· {t("home.forProfile", { name: profile.name })}</span>}
        </span>
        <h1 id="greeting" className="mt-5 font-serif text-[2.4rem] font-bold leading-[1.05] tracking-tight [font-stretch:92%] sm:text-[3.6rem]">
          <span className="block">{t("home.hero")}</span>
          <span className={`relative block overflow-hidden ${lang === "ur" ? "h-[1.9em]" : "h-[1.2em]"}`}>
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={word}
                className="text-gradient absolute inset-x-0"
                initial={{ y: "100%", opacity: 0 }}
                animate={{ y: "0%", opacity: 1 }}
                exit={{ y: "-100%", opacity: 0 }}
                transition={{ type: "spring", stiffness: 260, damping: 28 }}
              >
                {t(ROTATING[word]!)}
              </motion.span>
            </AnimatePresence>
          </span>
        </h1>
        <p className="mx-auto mt-4 max-w-lg text-[1.02rem] leading-relaxed text-muted">{t("home.intro")}</p>
      </div>

      {alerts.length > 0 && (
        <div className="mt-6 text-start">
          <TrendAlertNote alerts={alerts} />
        </div>
      )}

      {/* Bento: every tile shows something different and alive */}
      <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-4 sm:grid-rows-[auto_auto]">
        <Tile href="/assistant" label={t("home.noorTitle")} delay={0} className="flex-col sm:col-span-2 sm:row-span-2" >
          <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-accent-ink">
            <SparkIcon size={15} /> Noor
          </span>
          <NoorOrb />
          <span className="font-serif text-2xl font-bold tracking-tight">{t("home.noorTitle")}</span>
          <span className="mt-1 text-sm leading-relaxed text-muted">{t("home.noorText")}</span>
          <LanguageMarquee />
          <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-accent-ink" data-testid="talk-to-noor">
            {t("home.talkToNoor")} <NextIcon size={16} className="transition-transform group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1" />
          </span>
        </Tile>

        <Tile onClick={onMedicines} label={t("home.card.medicines")} delay={80} className="flex-col sm:col-span-2">
          <span className="flex items-center justify-between">
            <span className="flex items-center gap-2 font-serif text-lg font-bold tracking-tight">
              <PillIcon className="text-accent-ink" /> {t("home.card.medicines")}
            </span>
            <span className="text-xs text-muted">openFDA</span>
          </span>
          <PillsPreview />
          <span className="text-sm leading-snug text-muted">{t("home.card.medicinesText")}</span>
        </Tile>

        <Tile onClick={onVoice} label={t("home.card.voice")} delay={140} className="flex-col">
          <span className="flex items-center gap-2 font-serif text-lg font-bold tracking-tight">
            <MicIcon className="text-accent-ink" /> {t("home.card.voice")}
          </span>
          <WavePreview />
          <span className="mt-2 text-sm leading-snug text-muted">{t("home.card.voiceText")}</span>
        </Tile>

        <Tile onClick={onHowItWorks} label={t("home.card.how")} delay={200} className="flex-col">
          <span className="flex items-center gap-2 font-serif text-lg font-bold tracking-tight">
            <CubeIcon className="text-accent-ink" /> {t("home.card.how")}
          </span>
          <CubePreview />
          <span className="mt-3 text-sm leading-snug text-muted">{t("home.card.howText")}</span>
        </Tile>
      </div>

      {/* Recent results: real information, not more navigation */}
      <div className="vc-rise mt-3 grid gap-3 sm:grid-cols-2" style={{ animationDelay: "260ms" }}>
        <Link href="/medicines" className="glass tile flex min-h-16 items-center justify-between gap-3 rounded-3xl px-5 py-3">
          <span className="min-w-0">
            <span className="block text-xs text-muted">{t("home.lastCheck")}</span>
            <span className="latin block truncate text-sm font-medium">
              {lastCheck ? lastCheck.medicines.map((m) => m.input).join(" + ") : t("home.nothingYet")}
            </span>
          </span>
          {lastCheck?.result &&
            (() => {
              const top = highestSeverity(lastCheck.result.pairs);
              return top === "none" ? null : <SeverityBadge severity={top} label={t(`res.sev.${top}`)} />;
            })()}
        </Link>
        <Link href="/voice" className="glass tile flex min-h-16 items-center justify-between gap-3 rounded-3xl px-5 py-3">
          <span className="min-w-0">
            <span className="block text-xs text-muted">{t("home.lastVoice")}</span>
            <span className="block truncate text-sm font-medium">
              {lastVoice ? `${formatDate(lang, lastVoice.createdAt)} · ${lastVoice.features.f0MeanHz.toFixed(0)} Hz` : t("home.nothingYet")}
            </span>
          </span>
          <NextIcon size={18} className="shrink-0 text-muted rtl:rotate-180" />
        </Link>
      </div>
    </section>
  );
}
