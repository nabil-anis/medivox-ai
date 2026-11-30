"use client";

import { motion } from "motion/react";
import type { MessageKey } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { RULE_COUNT } from "@/lib/pharm/engine";
import { SUBSTANCES } from "@/lib/pharm/kb";
import { Reveal, Tilt } from "../fx/Tilt";
import { CaseStudy } from "./CaseStudy";

type Node = { title: MessageKey; text: MessageKey; tag: string };

const LAYERS: { title: MessageKey; tone: string; nodes: Node[] }[] = [
  {
    title: "arch.device",
    tone: "var(--tone-blue)",
    nodes: [
      { title: "arch.d.ui", text: "arch.d.uiT", tag: "react" },
      { title: "arch.d.engine", text: "arch.d.engineT", tag: "lib/pharm" },
      { title: "arch.d.dsp", text: "arch.d.dspT", tag: "lib/audio" },
      { title: "arch.d.audio", text: "arch.d.audioT", tag: "worklet" },
      { title: "arch.d.store", text: "arch.d.storeT", tag: "aes-gcm" },
    ],
  },
  {
    title: "arch.server",
    tone: "var(--tone-purple)",
    nodes: [
      { title: "arch.s.proxy", text: "arch.s.proxyT", tag: "proxy.ts" },
      { title: "arch.s.token", text: "arch.s.tokenT", tag: "/api/live-token" },
      { title: "arch.s.check", text: "arch.s.checkT", tag: "/api/check" },
      { title: "arch.s.limit", text: "arch.s.limitT", tag: "upstash · zod" },
    ],
  },
  {
    title: "arch.external",
    tone: "var(--tone-red)",
    nodes: [
      { title: "arch.e.live", text: "arch.e.liveT", tag: "wss" },
      { title: "arch.e.flash", text: "arch.e.flashT", tag: "https" },
      { title: "arch.e.fda", text: "arch.e.fdaT", tag: "https" },
    ],
  },
];

export function ArchitecturePage() {
  const { t } = useI18n();
  const params = { rules: String(RULE_COUNT), subs: String(SUBSTANCES.length) };
  const numbers: [MessageKey, string][] = [
    ["arch.n.tests", "168"],
    ["arch.n.rules", String(RULE_COUNT)],
    ["arch.n.subs", String(SUBSTANCES.length)],
    ["arch.n.langs", "16"],
    ["arch.n.apis", "7"],
  ];
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-24 pt-6 sm:px-6 sm:pt-10">
      <header className="max-w-3xl">
        <p className="eyebrow">{t("arch.eyebrow")}</p>
        <h1 className="display mt-3 text-[3rem] sm:text-[4.4rem]">
          {t("arch.title")}
        </h1>
        <div className="spectrum mt-4 w-24" aria-hidden="true" />
        <p className="mt-4 text-lg leading-relaxed text-muted">
          {t("arch.sub")}
        </p>
      </header>

      <CaseStudy />

      <div className="mt-28 max-w-3xl">
        <p className="eyebrow">{t("cs.hood")}</p>
        <p className="mt-2 text-lg text-muted">{t("cs.hoodSub")}</p>
      </div>

      <div
        className="relative mt-10 grid gap-6 lg:grid-cols-3"
        data-testid="architecture"
      >
        {LAYERS.map((layer, li) => (
          <motion.section
            key={layer.title}
            initial={{
              opacity: 0,
              y: 60,
              rotateY: li === 0 ? 25 : li === 2 ? -25 : 0,
              rotateX: 12,
            }}
            whileInView={{ opacity: 1, y: 0, rotateY: 0, rotateX: 0 }}
            viewport={{ once: true }}
            transition={{
              delay: li * 0.12,
              type: "spring",
              stiffness: 100,
              damping: 18,
            }}
            className="tone-card relative rounded-[28px] p-6"
            style={
              {
                "--tone": layer.tone,
                transformPerspective: 1200,
              } as React.CSSProperties
            }
          >
            <p className="eyebrow">
              0{li + 1} · {t(layer.title)}
            </p>
            <ul className="mt-5 space-y-3">
              {layer.nodes.map((n) => (
                <li key={n.title}>
                  <Tilt max={7} className="rounded-2xl">
                    <div className="preserve-3d rounded-2xl border border-border bg-card p-4 shadow-[0_18px_30px_-24px_var(--tone)]">
                      <div className="flex items-start justify-between gap-3">
                        <p className="font-serif text-lg leading-tight">
                          {t(n.title)}
                        </p>
                        <span
                          className="mono shrink-0 text-[0.65rem] tone-ink"
                          dir="ltr"
                        >
                          {n.tag}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm leading-relaxed text-muted">
                        {t(n.text, params)}
                      </p>
                    </div>
                  </Tilt>
                </li>
              ))}
            </ul>
            {li < 2 && (
              <span
                className="mono absolute -end-5 top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card text-sm lg:flex rtl:rotate-180"
                aria-hidden="true"
              >
                ⇄
              </span>
            )}
          </motion.section>
        ))}
      </div>

      <Reveal className="mt-6 grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <section className="glass rounded-[28px] p-6">
          <h2 className="eyebrow">{t("arch.flows")}</h2>
          <ul className="mt-4 space-y-3">
            {(["arch.f1", "arch.f2", "arch.f3", "arch.f4"] as const).map(
              (k, i) => (
                <li
                  key={k}
                  className="flex items-center gap-4 border-b border-border pb-3"
                >
                  <span className="mono text-xs text-accent-ink">F{i + 1}</span>
                  <span
                    className="relative h-px w-16 shrink-0 overflow-hidden bg-border"
                    aria-hidden="true"
                  >
                    <span
                      className="flow-dot absolute inset-y-0 w-4 bg-accent"
                      style={{ animationDelay: `${i * 0.4}s` }}
                    />
                  </span>
                  <span>{t(k)}</span>
                </li>
              ),
            )}
          </ul>
        </section>
        <section className="glass rounded-[28px] p-6">
          <h2 className="eyebrow">{t("arch.numbers")}</h2>
          <dl className="mt-4 grid grid-cols-2 gap-5 sm:grid-cols-3">
            {numbers.map(([k, v]) => (
              <div key={k}>
                <dt className="eyebrow text-[0.62rem] text-muted">{t(k)}</dt>
                <dd className="mt-1 font-serif text-4xl" dir="ltr">
                  {v}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </Reveal>
    </div>
  );
}
