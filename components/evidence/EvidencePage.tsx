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
  const positives = b.rows.filter((r) => r.expected !== "none");
  const negatives = b.rows.filter((r) => r.expected === "none");
  const caught = positives.filter((r) => r.got !== "none").length;
  const quiet = negatives.filter((r) => r.got === "none").length;
  const exactRight = b.rows.filter((r) => r.got === r.expected).length;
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

      {/* In simple terms: an exam with an answer sheet. */}
      <section
        className="mt-10 overflow-hidden rounded-[32px] border border-white/10 bg-[#0b0b12] p-6 text-white sm:p-10"
        aria-labelledby="ev-simple"
        data-testid="ev-simple"
      >
        <p className="text-sm font-semibold text-violet-300">
          {t("ev.simple.kicker")}
        </p>
        <h2
          id="ev-simple"
          className="display mt-2 text-[2.6rem] sm:text-[3.6rem]"
        >
          {t("ev.simple.title")}
        </h2>
        <ol className="mt-8 grid gap-4 sm:grid-cols-3">
          {(["ev.simple.s1", "ev.simple.s2", "ev.simple.s3"] as const).map(
            (k, i) => (
              <motion.li
                key={k}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="rounded-2xl border border-white/10 bg-white/[0.04] p-5"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-sm font-bold text-[#0b0b10]">
                  {i + 1}
                </span>
                <p className="mt-3 leading-relaxed text-white/85">
                  {t(k, { n: String(REFERENCE.length) })}
                </p>
              </motion.li>
            ),
          )}
        </ol>
        <div className="mt-8">
          <ul
            className="grid grid-cols-7 gap-2 sm:grid-cols-14"
            aria-label={t("ev.simple.score", {
              right: String(exactRight),
              n: String(b.rows.length),
            })}
          >
            {b.rows.map((r, i) => {
              const ok = r.got === r.expected;
              return (
                <motion.li
                  key={i}
                  title={`${r.items.join(" + ")}: ${r.expected} → ${r.got}`}
                  initial={{ scale: 0, opacity: 0 }}
                  whileInView={{ scale: 1, opacity: 1 }}
                  viewport={{ once: true }}
                  transition={{
                    delay: i * 0.025,
                    type: "spring",
                    stiffness: 300,
                    damping: 18,
                  }}
                  className={`flex aspect-square items-center justify-center rounded-xl text-sm font-bold ${ok ? "bg-emerald-400/90 text-[#05261b]" : "bg-rose-500 text-white"}`}
                >
                  {ok ? "✓" : "✕"}
                </motion.li>
              );
            })}
          </ul>
          <p className="mt-4 text-lg font-semibold" data-testid="ev-score">
            {t("ev.simple.score", {
              right: String(exactRight),
              n: String(b.rows.length),
            })}
            <span className="ms-3 text-sm font-normal text-white/60">
              <span className="me-1 inline-block h-2.5 w-2.5 rounded-sm bg-emerald-400 align-middle" />
              {t("ev.simple.right")} ·{" "}
              <span className="mx-1 inline-block h-2.5 w-2.5 rounded-sm bg-rose-500 align-middle" />
              {t("ev.simple.wrong")}
            </span>
          </p>
        </div>
        <ul className="mt-8 grid gap-4 sm:grid-cols-3">
          {[
            [
              "ev.simple.r1",
              "ev.simple.r1t",
              caught,
              positives.length,
              "#a78bfa",
            ],
            [
              "ev.simple.r2",
              "ev.simple.r2t",
              quiet,
              negatives.length,
              "#34d399",
            ],
            [
              "ev.simple.r3",
              "ev.simple.r3t",
              exactRight,
              b.rows.length,
              "#fb923c",
            ],
          ].map(([k, tk, a, n, c]) => (
            <li
              key={k as string}
              className="rounded-2xl p-5"
              style={{
                background: `color-mix(in srgb, ${c} 14%, transparent)`,
                boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${c} 40%, transparent)`,
              }}
            >
              <p className="font-serif text-4xl" dir="ltr">
                {a as number}/{n as number}
              </p>
              <p className="mt-2 font-semibold">
                {t(k as MessageKey, { a: String(a), b: String(n) })}
              </p>
              <p className="mt-1 text-sm text-white/65">
                {t(tk as MessageKey)}
              </p>
            </li>
          ))}
        </ul>
        <p className="mt-8 max-w-3xl leading-relaxed text-white/75">
          {t("ev.simple.why")}
        </p>
      </section>

      <h2 className="mt-16 font-serif text-[1.9rem]">{t("ev.tech")}</h2>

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
