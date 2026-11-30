"use client";

import { motion, useReducedMotion } from "motion/react";
import type { MessageKey } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { RULE_COUNT } from "@/lib/pharm/engine";
import { CheckIcon } from "../ui/icons";

/**
 * "Meet Ayesha": the whole product told as one visual story. Each scene is a
 * picture first and one short line second, so a non-medical audience can
 * follow it. Plain DOM/SVG only (no WebGL), so scrolling stays smooth.
 */

const view = { once: true, margin: "-15% 0px" } as const;

function Scene({
  n,
  tone,
  children,
}: {
  n: number;
  tone: string;
  children: React.ReactNode;
}) {
  const { t } = useI18n();
  return (
    <motion.li
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={view}
      transition={{ type: "spring", stiffness: 90, damping: 20 }}
      className="grid items-center gap-6 md:grid-cols-[1fr_1.15fr] md:gap-12"
      style={{ "--tone": tone } as React.CSSProperties}
      data-testid="cs-scene"
    >
      <div className={n % 2 === 0 ? "md:order-2" : ""}>
        <span
          className="mono inline-flex h-9 w-9 items-center justify-center rounded-full text-sm font-semibold text-[var(--on-ink)]"
          style={{ background: "var(--tone)" }}
        >
          {n}
        </span>
        <h3 className="mt-4 font-serif text-[1.9rem] leading-tight sm:text-[2.3rem]">
          {t(`cs.${n}.t` as MessageKey)}
        </h3>
        <p className="mt-2 max-w-md text-lg text-muted">
          {t(`cs.${n}.d` as MessageKey)}
        </p>
      </div>
      <div className="tone-card relative min-h-[260px] overflow-hidden rounded-[28px] p-6 sm:p-8">
        {children}
      </div>
    </motion.li>
  );
}

function Pill({
  label,
  color,
  delay = 0,
}: {
  label: string;
  color: string;
  delay?: number;
}) {
  return (
    <motion.span
      initial={{ opacity: 0, scale: 0.6, rotate: -8 }}
      whileInView={{ opacity: 1, scale: 1, rotate: 0 }}
      viewport={view}
      transition={{ delay, type: "spring", stiffness: 200, damping: 14 }}
      className="inline-flex items-center gap-3 rounded-full border border-border bg-card px-4 py-2.5 font-semibold"
    >
      <span className="flex h-5 w-10 overflow-hidden rounded-full">
        <span className="w-1/2" style={{ background: color }} />
        <span className="w-1/2 bg-white" />
      </span>
      <span className="latin">{label}</span>
    </motion.span>
  );
}

function S1() {
  const { t } = useI18n();
  return (
    <div className="flex h-full flex-col items-center justify-center gap-6">
      <div className="flex items-center gap-4">
        <span
          className="flex h-20 w-20 items-center justify-center rounded-full bg-[linear-gradient(135deg,#f472b6,#7c3aed)] text-4xl"
          aria-hidden="true"
        >
          👵
        </span>
        <span className="rounded-full bg-subtle px-3 py-1 text-sm font-semibold">
          {t("cs.1.age")}
        </span>
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <Pill label="Warfarin" color="#ef4444" delay={0.15} />
        <motion.span
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={view}
          transition={{ delay: 0.35 }}
          className="self-center text-2xl font-bold text-muted"
        >
          +
        </motion.span>
        <Pill label="Brufen 400" color="#f97316" delay={0.45} />
      </div>
    </div>
  );
}

function S2() {
  const { t } = useI18n();
  const reduce = useReducedMotion();
  return (
    <div className="flex h-full flex-col justify-center gap-6">
      <motion.p
        initial={{ opacity: 0, x: 30 }}
        whileInView={{ opacity: 1, x: 0 }}
        viewport={view}
        dir="rtl"
        lang="ur"
        className="ms-auto max-w-[90%] rounded-3xl rounded-ee-md bg-[var(--tone)] px-5 py-3.5 text-xl leading-loose text-[var(--on-ink)]"
      >
        {t("cs.2.q")}
      </motion.p>
      <div
        className="flex h-16 items-center justify-center gap-1.5"
        aria-hidden="true"
      >
        {Array.from({ length: 28 }, (_, i) => (
          <motion.span
            key={i}
            className="w-1.5 origin-center rounded-full bg-[var(--tone)]"
            style={{ height: 56 }}
            initial={{ scaleY: 0.15 }}
            animate={
              reduce
                ? undefined
                : { scaleY: [0.15, 0.3 + ((i * 37) % 70) / 100, 0.15] }
            }
            transition={{
              duration: 0.9 + (i % 5) * 0.12,
              repeat: Infinity,
              delay: i * 0.03,
            }}
          />
        ))}
      </div>
    </div>
  );
}

function S3() {
  const rows: [string, string][] = [
    ["Brufen 400", "Ibuprofen"],
    ["Warfarin", "Warfarin"],
  ];
  return (
    <div className="flex h-full flex-col justify-center gap-5">
      {rows.map(([a, b], i) => (
        <div key={a} className="flex items-center gap-3">
          <span className="latin flex-1 rounded-2xl border border-border bg-card px-4 py-3 text-center font-semibold">
            {a}
          </span>
          <svg
            width="56"
            height="16"
            viewBox="0 0 56 16"
            aria-hidden="true"
            className="shrink-0 rtl:-scale-x-100"
          >
            <motion.path
              d="M2 8 H48 M42 2 L50 8 L42 14"
              fill="none"
              stroke="var(--tone)"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              whileInView={{ pathLength: 1 }}
              viewport={view}
              transition={{ delay: 0.3 + i * 0.3, duration: 0.6 }}
            />
          </svg>
          <motion.span
            initial={{ opacity: 0, scale: 0.8 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={view}
            transition={{ delay: 0.7 + i * 0.3 }}
            className="latin flex-1 rounded-2xl px-4 py-3 text-center font-semibold text-[var(--on-ink)]"
            style={{ background: "var(--tone)" }}
          >
            {b}
          </motion.span>
        </div>
      ))}
    </div>
  );
}

function S4() {
  const { t } = useI18n();
  const lit = new Set([3, 11]);
  return (
    <div className="flex h-full flex-col justify-center gap-5">
      <div className="grid grid-cols-7 gap-2" aria-hidden="true">
        {Array.from({ length: RULE_COUNT }, (_, i) => (
          <motion.span
            key={i}
            className="aspect-square rounded-lg"
            initial={{
              opacity: 0.25,
              scale: 0.85,
              background: "var(--subtle)",
            }}
            whileInView={{
              opacity: 1,
              scale: lit.has(i) ? 1.08 : 1,
              background: lit.has(i)
                ? i === 3
                  ? "var(--danger)"
                  : "var(--warn)"
                : "var(--subtle)",
            }}
            viewport={view}
            transition={{ delay: 0.04 * i, duration: 0.3 }}
          />
        ))}
      </div>
      <p
        className="mono text-center text-3xl font-semibold"
        style={{ color: "var(--tone)" }}
      >
        {t("cs.4.time")}
      </p>
    </div>
  );
}

function S5() {
  const { t } = useI18n();
  return (
    <motion.figure
      initial={{ rotate: -3, opacity: 0, y: 20 }}
      whileInView={{ rotate: -1.5, opacity: 1, y: 0 }}
      viewport={view}
      className="mx-auto max-w-md rounded-2xl bg-[#fbfaf7] p-6 text-[#1b1b22] shadow-2xl"
    >
      <p className="mono text-[0.7rem] uppercase tracking-wider text-[#6b6b78]">
        {t("cs.5.label")}
      </p>
      <blockquote className="latin mt-3 font-serif text-xl leading-snug">
        “
        <motion.mark
          initial={{ backgroundSize: "0% 100%" }}
          whileInView={{ backgroundSize: "100% 100%" }}
          viewport={view}
          transition={{ delay: 0.5, duration: 0.9 }}
          className="bg-no-repeat text-inherit"
          style={{
            backgroundImage: "linear-gradient(#fde68a,#fde68a)",
            backgroundColor: "transparent",
          }}
        >
          {t("cs.5.quote")}
        </motion.mark>
        ”
      </blockquote>
    </motion.figure>
  );
}

function S6() {
  const { t } = useI18n();
  return (
    <div className="grid h-full items-center gap-5 sm:grid-cols-[auto_1fr]">
      <svg
        viewBox="0 0 100 160"
        className="mx-auto h-44 w-auto"
        aria-hidden="true"
      >
        <circle cx="50" cy="20" r="14" fill="var(--subtle)" />
        <rect
          x="28"
          y="38"
          width="44"
          height="66"
          rx="18"
          fill="var(--subtle)"
        />
        <rect
          x="31"
          y="104"
          width="15"
          height="52"
          rx="7"
          fill="var(--subtle)"
        />
        <rect
          x="54"
          y="104"
          width="15"
          height="52"
          rx="7"
          fill="var(--subtle)"
        />
        <motion.ellipse
          cx="54"
          cy="68"
          rx="11"
          ry="8"
          fill="var(--danger)"
          initial={{ opacity: 0.3 }}
          whileInView={{ opacity: [0.3, 1, 0.5, 1] }}
          viewport={view}
          transition={{ duration: 1.6, delay: 0.3 }}
        />
        <motion.path
          d="M50 40 V100"
          stroke="var(--danger)"
          strokeWidth="3"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          whileInView={{ pathLength: 1 }}
          viewport={view}
          transition={{ delay: 0.6, duration: 0.8 }}
        />
      </svg>
      <div>
        <span className="inline-flex rounded-full bg-[color-mix(in_srgb,var(--danger)_16%,transparent)] px-3 py-1 text-xs font-semibold uppercase tracking-wide text-[var(--danger)]">
          {t("lab.sev.severe")}
        </span>
        <p className="mt-3 font-serif text-2xl leading-tight">
          {t("cs.6.res")}
        </p>
        <p className="mt-3 flex items-start gap-2 font-medium">
          <CheckIcon size={16} className="mt-1 shrink-0 text-ok" />
          {t("cs.6.do")}
        </p>
      </div>
    </div>
  );
}

function S7() {
  const { t } = useI18n();
  const phone: MessageKey[] = ["cs.7.p1", "cs.7.p2", "cs.7.p3"];
  const cloud: MessageKey[] = ["cs.7.c1", "cs.7.c2"];
  return (
    <div className="grid h-full gap-4 sm:grid-cols-2">
      <div className="rounded-3xl border-2 border-[var(--tone-blue)] p-4">
        <p className="font-semibold">📱 {t("cs.7.phone")}</p>
        <ul className="mt-3 space-y-2 text-sm">
          {phone.map((k, i) => (
            <motion.li
              key={k}
              initial={{ opacity: 0, x: -12 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={view}
              transition={{ delay: 0.15 * i }}
              className="rounded-xl bg-subtle px-3 py-2"
            >
              🔒 {t(k)}
            </motion.li>
          ))}
        </ul>
      </div>
      <div className="rounded-3xl border-2 border-dashed border-border p-4">
        <p className="font-semibold">☁️ {t("cs.7.cloud")}</p>
        <ul className="mt-3 space-y-2 text-sm">
          {cloud.map((k, i) => (
            <motion.li
              key={k}
              initial={{ opacity: 0, x: 12 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={view}
              transition={{ delay: 0.4 + 0.15 * i }}
              className="rounded-xl bg-subtle px-3 py-2"
            >
              ↗ {t(k)}
            </motion.li>
          ))}
        </ul>
      </div>
    </div>
  );
}

const SCENES: { tone: string; C: () => React.ReactElement }[] = [
  { tone: "var(--tone-purple)", C: S1 },
  { tone: "var(--tone-orange)", C: S2 },
  { tone: "var(--tone-blue)", C: S3 },
  { tone: "var(--tone-purple)", C: S4 },
  { tone: "var(--tone-blue)", C: S5 },
  { tone: "var(--tone-red)", C: S6 },
  { tone: "var(--tone-blue)", C: S7 },
];

export function CaseStudy() {
  const { t } = useI18n();
  return (
    <section
      className="mt-6"
      data-testid="case-study"
      aria-labelledby="cs-title"
    >
      <p className="eyebrow">{t("cs.kicker")}</p>
      <h2
        id="cs-title"
        className="display mt-3 max-w-3xl text-[2.6rem] sm:text-[3.6rem]"
      >
        {t("cs.title")}
      </h2>
      <p className="mt-3 max-w-xl text-lg text-muted">{t("cs.sub")}</p>
      <ol className="mt-14 space-y-20 sm:space-y-28">
        {SCENES.map(({ tone, C }, i) => (
          <Scene key={i} n={i + 1} tone={tone}>
            <C />
          </Scene>
        ))}
      </ol>
    </section>
  );
}
