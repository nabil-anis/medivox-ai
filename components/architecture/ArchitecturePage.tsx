"use client";

import { motion } from "motion/react";
import type { MessageKey } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { RULE_COUNT } from "@/lib/pharm/engine";
import { SUBSTANCES } from "@/lib/pharm/kb";

type Node = { title: MessageKey; text: MessageKey; tag: string };

const LAYERS: { title: MessageKey; dark?: boolean; nodes: Node[] }[] = [
  {
    title: "arch.device",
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
    nodes: [
      { title: "arch.s.proxy", text: "arch.s.proxyT", tag: "proxy.ts" },
      { title: "arch.s.token", text: "arch.s.tokenT", tag: "/api/live-token" },
      { title: "arch.s.check", text: "arch.s.checkT", tag: "/api/check" },
      { title: "arch.s.limit", text: "arch.s.limitT", tag: "upstash · zod" },
    ],
  },
  {
    title: "arch.external",
    dark: true,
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
        <h1 className="display mt-3 text-[3rem] sm:text-[4.4rem]">{t("arch.title")}</h1>
        <p className="mt-4 text-lg leading-relaxed text-muted">{t("arch.sub")}</p>
      </header>

      <div className="relative mt-12 grid gap-6 lg:grid-cols-3" data-testid="architecture">
        {LAYERS.map((layer, li) => (
          <motion.section
            key={layer.title}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: li * 0.1, type: "spring", stiffness: 200, damping: 26 }}
            className={`relative rounded-[28px] p-6 ${layer.dark ? "terminal" : "glass"}`}
          >
            <p className={`eyebrow ${layer.dark ? "text-[var(--term-ok)]" : ""}`}>
              0{li + 1} · {t(layer.title)}
            </p>
            <ul className="mt-5 space-y-3">
              {layer.nodes.map((n) => (
                <li key={n.title} className={`rounded-2xl border p-4 ${layer.dark ? "border-white/10" : "border-border bg-bg/60"}`}>
                  <div className="flex items-start justify-between gap-3">
                    <p className={`font-serif text-lg leading-tight ${layer.dark ? "text-[var(--term-text)]" : ""}`} style={layer.dark ? { fontFamily: "var(--font-display)", fontSize: "1.15rem" } : undefined}>
                      {t(n.title)}
                    </p>
                    <span className={`mono shrink-0 text-[0.65rem] ${layer.dark ? "text-[var(--term-dim)]" : "text-muted"}`} dir="ltr">
                      {n.tag}
                    </span>
                  </div>
                  <p className={`mt-1.5 text-sm leading-relaxed ${layer.dark ? "text-[var(--term-dim)]" : "text-muted"}`} style={layer.dark ? { fontFamily: "var(--font-sans)" } : undefined}>
                    {t(n.text, params)}
                  </p>
                </li>
              ))}
            </ul>
            {li < 2 && (
              <span className="mono absolute -end-5 top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card text-sm lg:flex rtl:rotate-180" aria-hidden="true">
                ⇄
              </span>
            )}
          </motion.section>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <section className="glass rounded-[28px] p-6">
          <h2 className="eyebrow">{t("arch.flows")}</h2>
          <ul className="mt-4 space-y-3">
            {(["arch.f1", "arch.f2", "arch.f3", "arch.f4"] as const).map((k, i) => (
              <li key={k} className="flex items-center gap-4 border-b border-border pb-3">
                <span className="mono text-xs text-accent-ink">F{i + 1}</span>
                <span className="relative h-px w-16 shrink-0 overflow-hidden bg-border" aria-hidden="true">
                  <span className="flow-dot absolute inset-y-0 w-4 bg-accent" style={{ animationDelay: `${i * 0.4}s` }} />
                </span>
                <span>{t(k)}</span>
              </li>
            ))}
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
      </div>
    </div>
  );
}
