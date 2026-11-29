"use client";

import { motion } from "motion/react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { MessageKey } from "@/lib/i18n";
import type { Finding, Severity } from "@/lib/pharm/engine";
import { ENZYMES, type Substance } from "@/lib/pharm/kb";
import { FAST, formatTime, MEALS, type Schedule } from "@/lib/pharm/schedule";
import { AlertIcon, CheckIcon, InfoIcon } from "../ui/icons";
import { SEV_COLOR } from "./viz";

export const DRUG_COLORS = [
  "#2f6b4f",
  "#b45309",
  "#6d28d9",
  "#0369a1",
  "#be185d",
  "#4d7c0f",
  "#c2410c",
  "#475569",
];

/* ---------------- CYP450 enzyme map ---------------- */

export function EnzymeMap({
  substances,
  findings,
}: {
  substances: Substance[];
  findings: Finding[];
}) {
  const { t } = useI18n();
  const collisions = findings.filter(
    (f) =>
      f.detail?.enzyme &&
      (f.rule === "cypInhibition" ||
        f.rule === "cypInduction" ||
        f.rule === "prodrugBlocked"),
  );
  const hot = new Set(
    collisions.flatMap((f) => [
      `${f.detail!.perpetrator}:${f.detail!.enzyme}`,
      `${f.detail!.victim}:${f.detail!.enzyme}`,
    ]),
  );
  const relevant = substances.filter((s) => s.cyp);
  const name = (id?: string) =>
    substances.find((s) => s.id === id)?.name ?? id ?? "";
  return (
    <div>
      <div className="overflow-x-auto">
        <table className="mono w-full min-w-[420px] border-separate border-spacing-1 text-xs">
          <thead>
            <tr>
              <th className="text-start font-normal text-muted" />
              {ENZYMES.map((e) => (
                <th
                  key={e}
                  className="px-1 py-1 text-center font-medium text-muted"
                >
                  {e}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {relevant.map((s) => (
              <tr key={s.id}>
                <td className="whitespace-nowrap pe-2 text-text">{s.name}</td>
                {ENZYMES.map((e) => {
                  const inh = s.cyp?.inh?.[e];
                  const ind = s.cyp?.ind?.[e];
                  const sub = s.cyp?.sub?.includes(e);
                  const label = inh
                    ? inh === "strong"
                      ? "I+"
                      : "I"
                    : ind
                      ? "↑"
                      : sub
                        ? "S"
                        : "";
                  const isHot = hot.has(`${s.id}:${e}`);
                  return (
                    <td
                      key={e}
                      className="h-8 rounded-md text-center"
                      style={{
                        background: isHot
                          ? "color-mix(in srgb, var(--danger) 18%, transparent)"
                          : label
                            ? "var(--subtle)"
                            : "transparent",
                        color: isHot ? "var(--danger)" : "var(--text)",
                        fontWeight: isHot ? 600 : 400,
                      }}
                    >
                      {label}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="mt-4 space-y-2 text-sm">
        {collisions.length === 0 && (
          <li className="text-muted">{t("lab.enzymesNone")}</li>
        )}
        {collisions.map((f, i) => (
          <li
            key={i}
            className="mono flex flex-wrap items-center gap-2 text-xs"
          >
            <span className="rounded-full border border-border px-2 py-0.5">
              {name(f.detail!.perpetrator)}
            </span>
            <span style={{ color: SEV_COLOR[f.severity] }}>
              {f.rule === "cypInduction" ? "━━ ↑ CYP" : "━━ ⊣ CYP"}
              {f.detail!.enzyme} ━━▶
            </span>
            <span className="rounded-full border border-border px-2 py-0.5">
              {name(f.detail!.victim)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------------- Findings ---------------- */

function SevChip({ severity }: { severity: Severity }) {
  const { t } = useI18n();
  const Icon = severity === "mild" ? InfoIcon : AlertIcon;
  return (
    <span
      className="mono inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.7rem] font-medium uppercase tracking-wider"
      style={{
        color: SEV_COLOR[severity],
        background: "color-mix(in srgb, currentColor 12%, transparent)",
      }}
    >
      <Icon size={13} /> {t(`lab.sev.${severity}`)}
    </span>
  );
}

export function FindingsList({
  findings,
  substances,
}: {
  findings: Finding[];
  substances: Substance[];
}) {
  const { t } = useI18n();
  const name = (id: string) => substances.find((s) => s.id === id)?.name ?? id;
  if (!findings.length)
    return <p className="text-muted">{t("lab.noFindings")}</p>;
  return (
    <ol className="space-y-3">
      {findings.map((f, i) => {
        const params = {
          names: f.members.map(name).join(" + "),
          score: String(f.detail?.score ?? ""),
          enzyme: f.detail?.enzyme ?? "",
          perp: f.detail?.perpetrator ? name(f.detail.perpetrator) : "",
          victim: f.detail?.victim ? name(f.detail.victim) : "",
        };
        return (
          <motion.li
            key={`${f.rule}-${i}`}
            initial={{ opacity: 0, y: 30, rotateX: -18 }}
            animate={{ opacity: 1, y: 0, rotateX: 0 }}
            transition={{
              delay: Math.min(i, 8) * 0.06,
              type: "spring",
              stiffness: 140,
              damping: 18,
            }}
            style={
              {
                transformPerspective: 900,
                transformOrigin: "50% 0%",
                "--tone": SEV_COLOR[f.severity],
              } as React.CSSProperties
            }
            className="tone-card rounded-2xl p-5"
            data-testid="lab-finding"
            data-rule={f.rule}
            data-severity={f.severity}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <SevChip severity={f.severity} />
              <span className="mono text-[0.7rem] uppercase tracking-wider text-muted">
                rule · {f.rule}
              </span>
            </div>
            <h3 className="mt-3 font-serif text-[1.35rem] leading-snug">
              {t(`lab.r.${f.rule}.title` as MessageKey, params)}
            </h3>
            <p className="mt-1.5 leading-relaxed text-text/85">
              {t(`lab.r.${f.rule}.why` as MessageKey, params)}
            </p>
            <p className="mt-2 flex items-start gap-2 text-sm text-accent-ink">
              <CheckIcon size={15} className="mt-0.5 shrink-0" />{" "}
              {t(`lab.r.${f.rule}.tip` as MessageKey, params)}
            </p>
          </motion.li>
        );
      })}
    </ol>
  );
}

/* ---------------- Dose clock ---------------- */

export function DoseClock({
  schedule,
  ramadan,
}: {
  schedule: Schedule;
  ramadan: boolean;
}) {
  const { t } = useI18n();
  const C = 160;
  const R = 128;
  const xy = (min: number, r: number) => {
    const a = (min / 1440) * Math.PI * 2 - Math.PI / 2;
    return [C + r * Math.cos(a), C + r * Math.sin(a)] as const;
  };
  const arc = (from: number, to: number, r: number) => {
    const [x1, y1] = xy(from, r);
    const [x2, y2] = xy(to, r);
    const large = (to - from + 1440) % 1440 > 720 ? 1 : 0;
    return `M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2}`;
  };
  const meals = ramadan ? MEALS.ramadan : MEALS.normal;
  // Group doses that share a time so their dots do not overlap.
  const stacks = new Map<number, number>();
  return (
    <div className="grid items-center gap-6 md:grid-cols-[minmax(0,340px)_1fr]">
      <svg
        viewBox="0 0 320 320"
        className="mx-auto w-full max-w-[340px]"
        role="img"
        aria-label={schedule.doses
          .map((d) => `${d.name} ${formatTime(d.at)}`)
          .join(", ")}
      >
        <circle
          cx={C}
          cy={C}
          r={R}
          fill="none"
          stroke="var(--border)"
          strokeWidth="1.5"
        />
        {ramadan && (
          <path
            d={arc(FAST.start, FAST.end, R)}
            fill="none"
            stroke="var(--saffron)"
            strokeOpacity="0.35"
            strokeWidth="14"
            strokeLinecap="round"
          />
        )}
        {Array.from({ length: 24 }, (_, h) => {
          const [x1, y1] = xy(h * 60, R - 6);
          const [x2, y2] = xy(h * 60, R + (h % 3 === 0 ? 6 : 2));
          const [tx, ty] = xy(h * 60, R + 18);
          return (
            <g key={h}>
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="var(--muted)"
                strokeWidth={h % 3 === 0 ? 1.5 : 1}
              />
              {h % 3 === 0 && (
                <text
                  x={tx}
                  y={ty}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize="10"
                  className="mono"
                  fill="var(--muted)"
                >
                  {String(h).padStart(2, "0")}
                </text>
              )}
            </g>
          );
        })}
        {meals.map((m) => {
          const [x, y] = xy(m, R);
          return (
            <rect
              key={m}
              x={x - 5}
              y={y - 5}
              width="10"
              height="10"
              rx="2"
              fill="var(--card)"
              stroke="var(--text)"
              strokeWidth="1.5"
              transform={`rotate(45 ${x} ${y})`}
            />
          );
        })}
        {schedule.doses.map((d, i) => {
          const k = stacks.get(d.at) ?? 0;
          stacks.set(d.at, k + 1);
          const [x, y] = xy(d.at, R - 22 - k * 16);
          return (
            <motion.circle
              key={`${d.id}-${d.at}-${i}`}
              cx={x}
              cy={y}
              r="6.5"
              fill={DRUG_COLORS[d.color % DRUG_COLORS.length]}
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: i * 0.04 }}
              style={{ transformOrigin: `${x}px ${y}px` }}
            />
          );
        })}
        <text
          x={C}
          y={C - 6}
          textAnchor="middle"
          className="mono"
          fontSize="11"
          fill="var(--muted)"
        >
          {ramadan ? t("lab.ramadan").toUpperCase() : "24 H"}
        </text>
        {ramadan && (
          <text
            x={C}
            y={C + 12}
            textAnchor="middle"
            className="mono"
            fontSize="10"
            fill="var(--saffron-ink)"
          >
            {t("lab.fast")} {formatTime(FAST.start)}–{formatTime(FAST.end)}
          </text>
        )}
      </svg>
      <div>
        <ol className="space-y-1.5" data-testid="dose-list">
          {schedule.doses.map((d, i) => (
            <li
              key={`${d.id}-${d.at}-${i}`}
              className="flex items-center gap-3 border-b border-border py-1.5 text-sm"
            >
              <span className="mono w-12 shrink-0 text-muted">
                {formatTime(d.at)}
              </span>
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{
                  background: DRUG_COLORS[d.color % DRUG_COLORS.length],
                }}
              />
              <span className="font-medium">{d.name}</span>
              <span className="ms-auto text-xs text-muted">
                {t(`lab.slot.${d.slot}`)}
              </span>
            </li>
          ))}
        </ol>
        <ul className="mt-4 space-y-1.5 text-sm">
          {schedule.notes.map((n, i) => (
            <li
              key={i}
              className={`flex items-start gap-2 ${n.kind === "spacing" ? (n.ok ? "text-ok" : "text-danger") : "text-warn"}`}
            >
              {n.kind === "spacing" && n.ok ? (
                <CheckIcon size={15} className="mt-0.5 shrink-0" />
              ) : (
                <AlertIcon size={15} className="mt-0.5 shrink-0" />
              )}
              <span>
                {n.kind === "spacing"
                  ? t(n.ok ? "lab.spacingOk" : "lab.spacingBad", {
                      a: n.a,
                      b: n.b,
                      h: String(n.hours),
                    })
                  : n.kind === "ramadanThreeTimes"
                    ? t("lab.ram.three", { name: n.name })
                    : n.kind === "ramadanSulfonylurea"
                      ? t("lab.ram.sulfonylurea", { name: n.name })
                      : n.kind === "ramadanDiuretic"
                        ? t("lab.ram.diuretic", { name: n.name })
                        : t("lab.ram.insulin", { name: n.name })}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
