"use client";

import { motion } from "motion/react";
import { useMemo, useState } from "react";
import type { MessageKey } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/I18nProvider";
import {
  CLASSES,
  REFERENCE,
  runBenchmark,
  type Expected,
} from "@/lib/pharm/benchmark";
import { Reveal, Tilt } from "../fx/Tilt";
import { CheckIcon, CloseIcon, ResetIcon } from "../ui/icons";

const sevLabel: Record<Expected, MessageKey> = {
  none: "lab.sev.none",
  mild: "lab.sev.mild",
  moderate: "lab.sev.moderate",
  severe: "lab.sev.severe",
};
const pct = (x: number) => `${Math.round(x * 100)}%`;
const TONES = [
  "var(--tone-purple)",
  "var(--tone-blue)",
  "var(--tone-red)",
  "var(--tone-orange)",
  "var(--accent-ink)",
];

export function EvidencePage() {
  const { t } = useI18n();
  const [run, setRun] = useState(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `run` re-runs the benchmark on demand.
  const b = useMemo(() => runBenchmark(), [run]);
  const max = Math.max(
    ...CLASSES.flatMap((e) => CLASSES.map((g) => b.confusion[e][g])),
  );

  const metrics: [MessageKey, MessageKey, string][] = [
    ["ev.sens", "ev.sensHelp", pct(b.sensitivity)],
    ["ev.spec", "ev.specHelp", pct(b.specificity)],
    ["ev.exact", "ev.exactHelp", pct(b.exact)],
    ["ev.kappa", "ev.kappaHelp", b.kappa.toFixed(2)],
    ["ev.latency", "ev.latencyHelp", `${(b.meanMs * 1000).toFixed(0)} µs`],
  ];

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-24 pt-6 sm:px-6 sm:pt-10">
      <header className="max-w-3xl">
        <p className="eyebrow">{t("ev.eyebrow")}</p>
        <h1 className="display mt-3 text-[2.8rem] sm:text-[4.2rem]">
          {t("ev.title")}
        </h1>
        <div className="spectrum mt-4 w-24" aria-hidden="true" />
        <p className="mt-4 text-lg leading-relaxed text-muted">
          {t("ev.sub", { n: String(REFERENCE.length) })}
        </p>
      </header>

      <section
        className="glass mt-10 rounded-[32px] p-6 lg:p-8"
        aria-label={t("ev.eyebrow")}
      >
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-5">
          {metrics.map(([k, h, v], i) => (
            <motion.div
              key={`${k}-${run}`}
              initial={{ opacity: 0, y: 30, rotateY: -40 }}
              animate={{ opacity: 1, y: 0, rotateY: 0 }}
              transition={{
                delay: i * 0.08,
                type: "spring",
                stiffness: 120,
                damping: 16,
              }}
              style={
                {
                  "--tone": TONES[i % TONES.length],
                  transformPerspective: 800,
                } as React.CSSProperties
              }
            >
              <Tilt
                max={10}
                glare={false}
                className="tone-card rounded-2xl p-4"
              >
                <dt className="eyebrow text-[0.65rem]">{t(k)}</dt>
                <dd
                  className="tone-ink mt-1 font-serif text-[2.6rem] leading-none"
                  dir="ltr"
                  data-testid={`metric-${k}`}
                >
                  {v}
                </dd>
                <p className="mt-2 text-xs text-muted">{t(h)}</p>
              </Tilt>
            </motion.div>
          ))}
        </dl>
        <button
          type="button"
          onClick={() => setRun((r) => r + 1)}
          className="mono mt-6 inline-flex min-h-11 items-center gap-2 rounded-full border border-border px-4 text-xs hover:bg-subtle"
        >
          <ResetIcon size={14} /> {t("ev.rerun")}
        </button>
      </section>

      <Reveal className="mt-6 grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        <section className="glass rounded-[28px] p-6">
          <h2 className="eyebrow">{t("ev.matrix")}</h2>
          <p className="mt-1 text-sm text-muted">{t("ev.matrixHelp")}</p>
          <div className="mt-5 overflow-x-auto" dir="ltr">
            <table className="mono w-full border-separate border-spacing-1.5 text-sm">
              <thead>
                <tr>
                  <th className="p-1 text-start text-[0.65rem] font-normal uppercase text-muted">
                    {t("ev.expected")} ↓ / {t("ev.got")} →
                  </th>
                  {CLASSES.map((c) => (
                    <th
                      key={c}
                      className="p-1 text-[0.7rem] font-medium uppercase text-muted"
                    >
                      {t(sevLabel[c])}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {CLASSES.map((e) => (
                  <tr key={e}>
                    <th className="p-1 text-start text-[0.7rem] font-medium uppercase text-muted">
                      {t(sevLabel[e])}
                    </th>
                    {CLASSES.map((g) => {
                      const v = b.confusion[e][g];
                      const diag = e === g;
                      return (
                        <td
                          key={g}
                          className="h-14 rounded-xl text-center text-lg"
                          style={{
                            background: v
                              ? diag
                                ? `color-mix(in srgb, var(--accent) ${20 + (v / max) * 60}%, transparent)`
                                : `color-mix(in srgb, var(--danger) ${15 + (v / max) * 40}%, transparent)`
                              : "var(--subtle)",
                            fontWeight: v ? 600 : 400,
                            color: v ? "var(--text)" : "var(--muted)",
                          }}
                        >
                          {v}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="glass rounded-[28px] p-6">
          <h2 className="eyebrow">{t("ev.method")}</h2>
          <ol className="mt-4 space-y-3 leading-relaxed">
            {(["ev.m1", "ev.m2", "ev.m3", "ev.m4"] as const).map((k, i) => (
              <li key={k} className="flex gap-3">
                <span className="mono mt-0.5 text-xs text-accent-ink">
                  0{i + 1}
                </span>
                <span>{t(k)}</span>
              </li>
            ))}
          </ol>
        </section>
      </Reveal>

      <Reveal>
        <section className="glass mt-6 rounded-[28px] p-6">
          <h2 className="eyebrow">{t("ev.cases")}</h2>
          <div className="mt-4 overflow-x-auto">
            <table
              className="w-full min-w-[640px] text-sm"
              data-testid="ev-cases"
            >
              <thead>
                <tr className="mono text-start text-[0.68rem] uppercase tracking-wider text-muted">
                  <th className="py-2 text-start font-normal">
                    {t("ev.case")}
                  </th>
                  <th className="py-2 text-start font-normal">{t("ev.ref")}</th>
                  <th className="py-2 text-start font-normal">
                    {t("ev.engine")}
                  </th>
                  <th className="py-2 text-start font-normal">{t("ev.why")}</th>
                </tr>
              </thead>
              <tbody>
                {b.rows.map((r, i) => {
                  const ok = r.got === r.expected;
                  return (
                    <tr key={i} className="border-t border-border">
                      <td className="latin py-2.5 pe-3 font-medium capitalize">
                        {r.items.join(" + ")}
                      </td>
                      <td className="mono py-2.5 pe-3 text-xs uppercase">
                        {t(sevLabel[r.expected])}
                      </td>
                      <td
                        className={`mono py-2.5 pe-3 text-xs uppercase ${ok ? "text-ok" : "text-danger"}`}
                      >
                        <span className="inline-flex items-center gap-1.5">
                          {ok ? (
                            <CheckIcon size={13} />
                          ) : (
                            <CloseIcon size={13} />
                          )}{" "}
                          {t(sevLabel[r.got])}
                        </span>
                      </td>
                      <td className="latin py-2.5 text-muted">{r.note}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </Reveal>
    </div>
  );
}
