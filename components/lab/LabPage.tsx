"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { MessageKey } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { analyse, overall } from "@/lib/pharm/engine";
import { findSubstance, searchSubstances } from "@/lib/pharm/kb";
import { buildSchedule } from "@/lib/pharm/schedule";
import { useActiveProfile } from "@/lib/store/store";
import { CloseIcon, PlusIcon, SparkIcon } from "../ui/icons";
import { PlainFindings, SingleProfile } from "./Plain";
import { BodyMap, NetworkGraph, Panel, Radar, SEV_COLOR } from "./viz";
import { DoseClock, DRUG_COLORS, EnzymeMap, FindingsList } from "./viz2";

const PRESETS: { key: MessageKey; items: string[] }[] = [
  {
    key: "lab.preset.elderly",
    items: ["Coumadin", "Cordarone", "Lasix", "Lanoxin", "Risek", "Panadol"],
  },
  {
    key: "lab.preset.ramadan",
    items: ["Glucophage", "Amaryl", "Zestril", "Lipitor", "karela juice"],
  },
  {
    key: "lab.preset.flu",
    items: ["Panadol", "Calpol", "Piriton", "Avil", "Brufen"],
  },
  { key: "lab.preset.pain", items: ["Zestril", "Lasix", "Brufen", "Ponstan"] },
  {
    key: "lab.preset.anxiety",
    items: ["Tramal", "Xanax", "Zoloft", "Klaricid"],
  },
];

function Terminal({
  lines,
  title,
  count,
}: {
  lines: { t: number; level: string; text: string }[];
  title: string;
  count: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.scrollTo({ top: box.current.scrollHeight });
  }, [lines]);
  const color = (l: string) =>
    l === "MATCH"
      ? "var(--term-match)"
      : l === "WARN"
        ? "var(--term-warn)"
        : l === "OK"
          ? "var(--term-ok)"
          : "var(--term-text)";
  return (
    <div
      className="terminal flex h-full min-h-[300px] flex-col overflow-hidden rounded-3xl"
      dir="ltr"
      data-testid="engine-console"
    >
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-3 text-[0.78rem]">
        <span className="flex items-center gap-2 font-medium">
          <span className="h-2 w-2 rounded-full bg-[var(--term-ok)]" /> {title}
        </span>
        <span className="text-[var(--term-dim)]">{count}</span>
      </div>
      <div
        ref={box}
        className="flex-1 overflow-y-auto px-5 py-3"
        style={{ maxHeight: 340 }}
      >
        {lines.map((l, i) => (
          <div key={i} className="flex gap-3 whitespace-pre-wrap break-words">
            <span className="shrink-0 text-[var(--term-dim)]">
              {l.t.toFixed(3).padStart(7, " ")}
            </span>
            <span
              className="w-12 shrink-0 font-medium"
              style={{ color: color(l.level) }}
            >
              {l.level}
            </span>
            <span>{l.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Remounts per profile so the lab starts from that person's own medicines when the engine knows them. */
export function LabPage() {
  const profile = useActiveProfile();
  const own = profile.medicines.filter((m) => findSubstance(m));
  return <Lab key={profile.id} initial={own} />;
}

function Lab({ initial }: { initial: string[] }) {
  const { t } = useI18n();
  const [items, setItems] = useState<string[]>(initial);
  const [draft, setDraft] = useState("");
  const [perDay, setPerDay] = useState<Record<string, number>>({});
  const [ramadan, setRamadan] = useState(false);

  const result = useMemo(() => analyse(items), [items]);
  const top = overall(result.findings);
  const schedule = useMemo(
    () =>
      buildSchedule(
        result.substances
          .filter((s) => s.kind === "medicine" && !s.id.endsWith("#dup"))
          .map((s) => ({
            substance: s,
            perDay: perDay[s.id] ?? (s.id === "metformin" ? 2 : 1),
          })),
        ramadan ? "ramadan" : "normal",
      ),
    [result.substances, perDay, ramadan],
  );
  const suggestions = draft.trim() ? searchSubstances(draft, 6) : [];

  const add = (name: string) => {
    const v = name.trim();
    if (
      !v ||
      items.length >= 10 ||
      items.some((x) => x.toLowerCase() === v.toLowerCase())
    )
      return setDraft("");
    setItems([...items, v]);
    setDraft("");
  };

  const status =
    result.substances.length < 2
      ? "empty"
      : result.findings.length
        ? "found"
        : "clear";
  const headline =
    status === "empty"
      ? t("lab.status.empty")
      : status === "clear"
        ? t("lab.status.clear")
        : result.findings.length === 1
          ? t("lab.status.foundOne")
          : t("lab.status.found", { n: String(result.findings.length) });
  const dot =
    status === "found"
      ? SEV_COLOR[top as "severe"]
      : status === "clear"
        ? "var(--ok)"
        : "var(--muted)";

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-24 pt-6 sm:px-6 sm:pt-10">
      <header className="max-w-3xl">
        <p className="eyebrow">{t("lab.eyebrow")}</p>
        <h1 className="display mt-3 text-[3rem] sm:text-[4.6rem]">
          {t("lab.title")}
        </h1>
        <div className="spectrum mt-4 w-24" aria-hidden="true" />
        <p className="mt-4 text-lg leading-relaxed text-muted">
          {t("lab.sub")}
        </p>
      </header>

      {/* Input first: type your own; ready-made cases are secondary. */}
      <section
        className="glass mt-10 rounded-[28px] p-6 sm:p-8"
        aria-labelledby="lab-input-title"
      >
        <h2
          id="lab-input-title"
          className="font-serif text-[1.9rem] leading-tight"
        >
          {t("lab.input.title")}
        </h2>
        <p className="mt-1 text-muted">{t("lab.input.help")}</p>
        <form
          className="mt-5 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            add(
              suggestions[0] && draft.trim().length > 2 && !findSubstance(draft)
                ? (suggestions[0].aliases[0] ?? suggestions[0].name)
                : draft,
            );
          }}
        >
          <label htmlFor="lab-input" className="sr-only">
            {t("lab.add")}
          </label>
          <input
            id="lab-input"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={t("lab.addPlaceholder")}
            className="min-h-14 w-full min-w-0 rounded-2xl border border-border bg-bg px-5 text-lg outline-none focus:border-accent"
            autoComplete="off"
            data-testid="lab-input"
          />
          <button
            type="submit"
            className="btn-primary flex min-h-14 shrink-0 items-center gap-2 rounded-2xl px-6 font-semibold"
          >
            <PlusIcon size={18} /> {t("common.add")}
          </button>
        </form>
        {suggestions.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-2">
            {suggestions.map((sg) => (
              <li key={sg.id}>
                <button
                  type="button"
                  onClick={() => add(sg.name)}
                  className="inline-flex min-h-11 items-center gap-2 rounded-full border border-dashed border-border px-3 text-sm hover:bg-subtle"
                >
                  {sg.name} <span className="text-muted">· {sg.class}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {items.length > 0 && (
          <ul
            className="mt-5 flex flex-wrap gap-2"
            aria-label={t("lab.metric.items")}
          >
            {items.map((it, i) => {
              const sub = findSubstance(it);
              const idx = result.substances.findIndex((x) => x.id === sub?.id);
              return (
                <li
                  key={it}
                  className="flex items-center gap-2 rounded-full border border-border bg-bg py-1 pe-1 ps-3 text-sm"
                  data-testid="lab-chip"
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{
                      background: sub
                        ? DRUG_COLORS[(idx >= 0 ? idx : i) % DRUG_COLORS.length]
                        : "var(--muted)",
                    }}
                  />
                  <span className="latin font-medium">{it}</span>
                  {sub && sub.name.toLowerCase() !== it.toLowerCase() && (
                    <span className="text-xs text-muted">{sub.name}</span>
                  )}
                  {sub?.kind === "medicine" && (
                    <select
                      aria-label={`${t("lab.perDay")}: ${it}`}
                      value={perDay[sub.id] ?? (sub.id === "metformin" ? 2 : 1)}
                      onChange={(e) =>
                        setPerDay({
                          ...perDay,
                          [sub.id]: Number(e.target.value),
                        })
                      }
                      className="h-8 rounded-full border border-border bg-card px-2 text-xs"
                    >
                      {[1, 2, 3].map((n) => (
                        <option key={n} value={n}>
                          {n}×
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    type="button"
                    onClick={() => setItems(items.filter((x) => x !== it))}
                    className="flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-subtle hover:text-text"
                    aria-label={`${t("common.remove")}: ${it}`}
                  >
                    <CloseIcon size={14} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {result.unknown.length > 0 && (
          <p className="mt-4 text-sm text-warn">
            {t("lab.unknown", { names: result.unknown.join(", ") })}
          </p>
        )}
        <div className="mt-6 border-t border-border pt-5">
          <p className="text-sm font-medium text-muted">{t("lab.presets2")}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {PRESETS.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => setItems(p.items)}
                className="inline-flex min-h-11 items-center rounded-full border border-border px-4 text-sm hover:bg-subtle"
              >
                {t(p.key)}
              </button>
            ))}
            {items.length > 0 && (
              <button
                type="button"
                onClick={() => setItems([])}
                className="inline-flex min-h-11 items-center px-3 text-sm text-muted hover:text-text"
              >
                {t("lab.clear")}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Verdict, then what it means in everyday words. */}
      <section className="mt-6" aria-live="polite">
        <div className="glass flex flex-col gap-5 rounded-[28px] p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div>
            <p className="flex items-center gap-4">
              <span
                className="h-3.5 w-3.5 shrink-0 rounded-full"
                style={{ background: dot }}
              />
              <span
                className="display text-[2.4rem] sm:text-[3rem]"
                data-testid="lab-status"
              >
                {headline}
              </span>
            </p>
            <p className="mt-2 max-w-xl leading-relaxed text-muted">
              {status === "empty"
                ? items.length === 1
                  ? t("lab.single.add")
                  : t("lab.status.emptyText")
                : status === "clear"
                  ? t("lab.status.clearText")
                  : t("lab.status.foundText", {
                      sev: t(`lab.sev.${top as "severe"}`),
                    })}
            </p>
          </div>
          <dl className="grid shrink-0 grid-cols-3 gap-6">
            {[
              ["lab.metric.items", String(result.substances.length)],
              ["lab.metric.findings", String(result.findings.length)],
              ["lab.metric.run", `${result.ms.toFixed(2)} ms`],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs text-muted">{t(k as MessageKey)}</dt>
                <dd className="mt-1 font-serif text-2xl" dir="ltr">
                  {v}
                </dd>
              </div>
            ))}
          </dl>
        </div>
        {result.findings.length > 0 && (
          <div className="mt-6">
            <h2 className="font-serif text-[1.9rem]">{t("lab.plain.title")}</h2>
            <div className="mt-4">
              <PlainFindings
                findings={result.findings}
                substances={result.substances}
              />
            </div>
          </div>
        )}
        {result.substances.length === 1 && (
          <div className="mt-6">
            <SingleProfile s={result.substances[0]!} />
          </div>
        )}
      </section>

      {result.substances.length > 0 && (
        <>
          {/* Visualisations */}
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <Panel
              title={t("lab.body")}
              help={t("lab.bodyHelp")}
              tone="var(--tone-red)"
              className="lg:col-span-2"
            >
              <BodyMap findings={result.findings} />
            </Panel>
            <Panel
              title={t("lab.network")}
              help={t("lab.networkHelp")}
              tone="var(--tone-purple)"
            >
              <NetworkGraph
                substances={result.substances}
                findings={result.findings}
              />
            </Panel>
            <Panel
              title={t("lab.radar")}
              help={t("lab.radarHelp")}
              tone="var(--tone-blue)"
            >
              <Radar scores={result.scores} />
            </Panel>
            <Panel
              title={t("lab.enzymes")}
              help={t("lab.enzymesHelp")}
              tone="var(--tone-orange)"
            >
              <EnzymeMap
                substances={result.substances}
                findings={result.findings}
              />
            </Panel>
          </div>

          <Panel
            title={t("lab.clock")}
            help={t("lab.clockHelp")}
            className="mt-6"
          >
            <label className="mb-4 inline-flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium">
              <input
                type="checkbox"
                checked={ramadan}
                onChange={(e) => setRamadan(e.target.checked)}
                className="h-5 w-5 accent-[var(--accent)]"
                data-testid="ramadan-toggle"
              />
              {t("lab.ramadan")}
            </label>
            <motion.div
              key={ramadan ? "r" : "n"}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
            >
              <DoseClock schedule={schedule} ramadan={ramadan} />
            </motion.div>
          </Panel>
        </>
      )}

      <details
        className="glass group mt-6 rounded-[28px] p-6"
        data-testid="lab-technical"
      >
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4">
          <span>
            <span className="block font-serif text-xl">
              {t("lab.tech.title")}
            </span>
            <span className="text-sm text-muted">{t("lab.tech.sub")}</span>
          </span>
          <span className="text-2xl text-muted transition-transform group-open:rotate-45">
            +
          </span>
        </summary>
        <div className="mt-6 grid gap-6 lg:grid-cols-[1.2fr_1fr]">
          <FindingsList
            findings={result.findings}
            substances={result.substances}
          />
          <Terminal
            lines={result.log}
            title={t("lab.console")}
            count={t("lab.lines", { n: String(result.log.length) })}
          />
        </div>
      </details>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
        <p className="max-w-2xl text-sm text-muted">{t("lab.disclaimer")}</p>
        <Link
          href="/assistant"
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border px-5 text-sm font-medium hover:bg-subtle"
        >
          <SparkIcon size={15} /> {t("lab.askNoor")}
        </Link>
      </div>
    </div>
  );
}
