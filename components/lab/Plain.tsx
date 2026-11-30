"use client";

import { motion } from "motion/react";
import type { MessageKey } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { Finding } from "@/lib/pharm/engine";
import type { Substance } from "@/lib/pharm/kb";
import { AlertIcon, CheckIcon, InfoIcon } from "../ui/icons";
import { SEV_COLOR } from "./viz";

/** Findings in everyday words, shown first: what could happen, and what to do. */
export function PlainFindings({
  findings,
  substances,
}: {
  findings: Finding[];
  substances: Substance[];
}) {
  const { t } = useI18n();
  const name = (id: string) =>
    substances.find((s) => s.id === id)?.name.replace(" (2nd product)", "") ??
    id;
  return (
    <ol className="grid gap-4 md:grid-cols-2" data-testid="plain-findings">
      {findings
        // The same effect through two enzymes reads as one finding for a non-expert.
        .filter(
          (f, i, all) =>
            all.findIndex(
              (g) =>
                g.rule === f.rule &&
                g.detail?.perpetrator === f.detail?.perpetrator &&
                g.detail?.victim === f.detail?.victim &&
                (f.detail?.victim
                  ? true
                  : g.members.join() === f.members.join()),
            ) === i,
        )
        .map((f, i) => {
          const params = {
            names: [...new Set(f.members.map(name))].join(" + "),
            score: String(f.detail?.score ?? ""),
            enzyme: f.detail?.enzyme ?? "",
            perp: f.detail?.perpetrator ? name(f.detail.perpetrator) : "",
            victim: f.detail?.victim ? name(f.detail.victim) : "",
          };
          const Icon = f.severity === "mild" ? InfoIcon : AlertIcon;
          return (
            <motion.li
              key={`${f.rule}-${i}`}
              initial={{ opacity: 0, y: 24, rotateX: -14 }}
              animate={{ opacity: 1, y: 0, rotateX: 0 }}
              transition={{
                delay: Math.min(i, 6) * 0.06,
                type: "spring",
                stiffness: 160,
                damping: 20,
              }}
              style={
                {
                  transformPerspective: 900,
                  "--tone": SEV_COLOR[f.severity],
                } as React.CSSProperties
              }
              className="tone-card flex flex-col rounded-3xl p-6"
              data-testid="lab-finding"
              data-rule={f.rule}
              data-severity={f.severity}
            >
              <span
                className="tone-ink inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide"
                style={{
                  background:
                    "color-mix(in srgb, var(--tone) 14%, transparent)",
                }}
              >
                <Icon size={14} /> {t(`lab.sev.${f.severity}`)}
              </span>
              <h3 className="mt-4 font-serif text-[1.6rem] leading-tight">
                {t(`lab.p.${f.rule}.title` as MessageKey, params)}
              </h3>
              <p className="mt-2 leading-relaxed text-text/85">
                {t(`lab.p.${f.rule}.why` as MessageKey, params)}
              </p>
              <div className="mt-auto pt-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                  {t("lab.plain.do")}
                </p>
                <p className="mt-1 flex items-start gap-2 font-medium">
                  <CheckIcon size={16} className="mt-1 shrink-0 text-ok" />{" "}
                  {t(`lab.p.${f.rule}.tip` as MessageKey, params)}
                </p>
              </div>
            </motion.li>
          );
        })}
    </ol>
  );
}

/** One item entered: explain what it does on its own, then invite a second. */
export function SingleProfile({ s }: { s: Substance }) {
  const { t } = useI18n();
  const facts: MessageKey[] = [];
  if (s.bleed) facts.push(`lab.s.${s.bleed}` as MessageKey);
  if (s.nsaid && s.bleed !== "nsaid") facts.push("lab.s.nsaid");
  if (s.qt) facts.push("lab.s.qt");
  if (s.sero) facts.push("lab.s.sero");
  if (s.cns) facts.push("lab.s.cns");
  if (s.acb && s.acb >= 2) facts.push("lab.s.acb");
  if (s.kUp) facts.push("lab.s.kUp");
  if (s.kDown) facts.push("lab.s.kDown");
  if (s.glucoseDown) facts.push("lab.s.glucose");
  if (s.hepatotoxic) facts.push("lab.s.liver");
  if (s.bpDown) facts.push("lab.s.bp");
  if (s.binder) facts.push("lab.s.binder");
  if (s.bindable) facts.push("lab.s.bindable");
  if (s.vitK) facts.push("lab.s.vitK");
  if (s.cyp?.inh || s.cyp?.ind) facts.push("lab.s.enzyme");
  const tips: MessageKey[] = [];
  if (s.food === "empty") tips.push("lab.s.empty");
  if (s.food === "with") tips.push("lab.s.with");
  if (s.time === "morning") tips.push("lab.s.morning");
  if (s.time === "night") tips.push("lab.s.night");
  return (
    <motion.section
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="tone-card rounded-3xl p-6 sm:p-8"
      style={{ "--tone": "var(--tone-blue)" } as React.CSSProperties}
      data-testid="single-profile"
    >
      <p className="eyebrow">
        {t("lab.single.class")}: {s.class}
      </p>
      <h2 className="mt-2 font-serif text-[2.2rem] leading-tight">
        {t("lab.single.title", { name: s.name })}
      </h2>
      <ul className="mt-4 space-y-2.5">
        {(facts.length ? facts : (["lab.s.none"] as MessageKey[])).map((k) => (
          <li key={k} className="flex items-start gap-3 leading-relaxed">
            <span
              className="mt-2 h-2 w-2 shrink-0 rounded-full"
              style={{ background: "var(--tone)" }}
            />
            {t(k)}
          </li>
        ))}
        {tips.map((k) => (
          <li key={k} className="flex items-start gap-3 font-medium">
            <CheckIcon size={16} className="mt-1 shrink-0 text-ok" />
            {t(k)}
          </li>
        ))}
      </ul>
      <p className="mt-5 rounded-2xl bg-subtle px-4 py-3 text-sm">
        {t("lab.single.add")}
      </p>
    </motion.section>
  );
}
