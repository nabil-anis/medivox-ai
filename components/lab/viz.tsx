"use client";

import { motion } from "motion/react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { Reveal, Tilt } from "../fx/Tilt";
import {
  AXES,
  edges,
  type Axis,
  type Finding,
  type Organ,
  type Severity,
} from "@/lib/pharm/engine";
import type { Substance } from "@/lib/pharm/kb";

export const SEV_COLOR: Record<Severity, string> = {
  severe: "var(--danger)",
  moderate: "var(--warn)",
  mild: "var(--muted)",
};
const RANK: Record<Severity, number> = { mild: 1, moderate: 2, severe: 3 };

export function Panel({
  title,
  help,
  children,
  className = "",
  tone,
}: {
  title: string;
  help?: string;
  children: React.ReactNode;
  className?: string;
  tone?: string;
}) {
  return (
    <Reveal className={`min-w-0 ${className}`}>
      <Tilt max={2.5} className="h-full rounded-[28px]">
        <section
          className={`${tone ? "tone-card" : "glass"} preserve-3d h-full rounded-[28px] p-6`}
          style={tone ? ({ "--tone": tone } as React.CSSProperties) : undefined}
        >
          <h2 className="eyebrow depth-1">{title}</h2>
          {help && <p className="depth-1 mt-1 text-sm text-muted">{help}</p>}
          <div className="depth-1 mt-4">{children}</div>
        </section>
      </Tilt>
    </Reveal>
  );
}

/* ---------------- Interaction network ---------------- */

export function NetworkGraph({
  substances,
  findings,
}: {
  substances: Substance[];
  findings: Finding[];
}) {
  const W = 420;
  const H = 320;
  const cx = W / 2;
  const cy = H / 2;
  const r =
    substances.length <= 1 ? 0 : Math.min(120, 60 + substances.length * 10);
  const pos = new Map(
    substances.map((s, i) => {
      const a =
        (i / Math.max(1, substances.length)) * Math.PI * 2 - Math.PI / 2;
      return [s.id, { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) }];
    }),
  );
  const es = edges(findings).filter((e) => pos.has(e.a) && pos.has(e.b));
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full"
      role="img"
      aria-label={
        es.map((e) => `${e.a} – ${e.b}: ${e.severity}`).join("; ") ||
        "no interactions"
      }
    >
      {es.map((e, i) => {
        const a = pos.get(e.a)!;
        const b = pos.get(e.b)!;
        return (
          <motion.line
            key={`${e.a}-${e.b}`}
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            stroke={SEV_COLOR[e.severity]}
            strokeWidth={
              e.severity === "severe"
                ? 4
                : e.severity === "moderate"
                  ? 2.5
                  : 1.5
            }
            strokeLinecap="round"
            strokeDasharray={e.severity === "mild" ? "4 5" : undefined}
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 0.9 }}
            transition={{ delay: 0.05 * i, duration: 0.6 }}
          />
        );
      })}
      {substances.map((s) => {
        const p = pos.get(s.id)!;
        const worst = es
          .filter((e) => e.a === s.id || e.b === s.id)
          .reduce<Severity | null>(
            (w, e) => (!w || RANK[e.severity] > RANK[w] ? e.severity : w),
            null,
          );
        return (
          <g key={s.id}>
            <motion.circle
              cx={p.x}
              cy={p.y}
              r={22}
              fill="var(--card)"
              stroke={worst ? SEV_COLOR[worst] : "var(--border)"}
              strokeWidth={worst ? 2.5 : 1.5}
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              style={{ transformOrigin: `${p.x}px ${p.y}px` }}
            />
            <text
              x={p.x}
              y={p.y + 4}
              textAnchor="middle"
              className="mono"
              fontSize="11"
              fill="var(--text)"
            >
              {s.name.slice(0, 2).toUpperCase()}
            </text>
            <text
              x={p.x}
              y={p.y + 38}
              textAnchor="middle"
              className="mono"
              fontSize="10.5"
              fill="var(--muted)"
            >
              {s.name.length > 16 ? `${s.name.slice(0, 15)}…` : s.name}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/* ---------------- Body map ---------------- */

const ORGANS: Record<Organ, { x: number; y: number; r: number }> = {
  brain: { x: 100, y: 34, r: 13 },
  eyes: { x: 100, y: 50, r: 6 },
  lungs: { x: 100, y: 118, r: 16 },
  heart: { x: 110, y: 132, r: 9 },
  liver: { x: 84, y: 160, r: 11 },
  stomach: { x: 116, y: 164, r: 10 },
  pancreas: { x: 100, y: 182, r: 7 },
  kidneys: { x: 100, y: 200, r: 9 },
  bladder: { x: 100, y: 240, r: 8 },
  blood: { x: 60, y: 200, r: 7 },
};

export function BodyMap({ findings }: { findings: Finding[] }) {
  const { t } = useI18n();
  const worst = new Map<Organ, Severity>();
  for (const f of findings)
    for (const o of f.organs)
      if (!worst.has(o) || RANK[f.severity] > RANK[worst.get(o)!])
        worst.set(o, f.severity);
  const list = [...worst.entries()].sort((a, b) => RANK[b[1]] - RANK[a[1]]);
  return (
    <div className="grid grid-cols-[minmax(0,180px)_1fr] items-center gap-4">
      <svg viewBox="0 0 200 400" className="w-full" aria-hidden="true">
        <g fill="var(--subtle)" stroke="var(--border)" strokeWidth="1.5">
          <circle cx="100" cy="40" r="26" />
          <rect x="90" y="64" width="20" height="16" rx="6" />
          <path d="M60 84 Q100 74 140 84 L150 190 Q148 232 132 262 L68 262 Q52 232 50 190 Z" />
          <path d="M60 90 L34 190 L42 194 L68 120" />
          <path d="M140 90 L166 190 L158 194 L132 120" />
          <path d="M72 262 L66 386 L90 386 L98 270" />
          <path d="M128 262 L134 386 L110 386 L102 270" />
        </g>
        {/* Blood: vessels along the arms */}
        <path
          d="M50 110 L40 186 M150 110 L160 186"
          stroke={
            worst.get("blood") ? SEV_COLOR[worst.get("blood")!] : "transparent"
          }
          strokeWidth="3"
          strokeLinecap="round"
        />
        {(Object.keys(ORGANS) as Organ[]).map((o) => {
          const p = ORGANS[o];
          const sev = worst.get(o);
          return (
            <g key={o}>
              {sev === "severe" && (
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={p.r + 6}
                  fill="none"
                  stroke="var(--danger)"
                  strokeWidth="1.5"
                  className="ring-pulse"
                  style={{ transformOrigin: `${p.x}px ${p.y}px` }}
                />
              )}
              <circle
                cx={p.x}
                cy={p.y}
                r={p.r}
                fill={sev ? SEV_COLOR[sev] : "var(--card)"}
                fillOpacity={sev ? 0.85 : 1}
                stroke={sev ? SEV_COLOR[sev] : "var(--border)"}
                strokeWidth="1.2"
              />
            </g>
          );
        })}
      </svg>
      <ul className="space-y-2 text-sm">
        {list.length === 0 && (
          <li className="text-muted">{t("lab.noFindings")}</li>
        )}
        {list.map(([o, sev]) => (
          <li
            key={o}
            className="flex items-center justify-between gap-3 border-b border-border pb-2"
          >
            <span className="font-medium">{t(`lab.organ.${o}`)}</span>
            <span
              className="mono text-xs uppercase"
              style={{ color: SEV_COLOR[sev] }}
            >
              {t(`lab.sev.${sev}`)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------------- Risk radar ---------------- */

export function Radar({ scores }: { scores: Record<Axis, number> }) {
  const { t } = useI18n();
  const C = 160;
  const R = 105;
  const pt = (i: number, v: number) => {
    const a = (i / AXES.length) * Math.PI * 2 - Math.PI / 2;
    return [
      C + (R * v * Math.cos(a)) / 3,
      C + (R * v * Math.sin(a)) / 3,
    ] as const;
  };
  const poly = AXES.map((a, i) =>
    pt(i, Math.max(0.15, scores[a])).join(","),
  ).join(" ");
  return (
    <svg
      viewBox="-40 -4 400 328"
      className="mx-auto w-full max-w-[400px]"
      role="img"
      aria-label={AXES.map((a) => `${t(`lab.axis.${a}`)} ${scores[a]}/3`).join(
        ", ",
      )}
    >
      {[1, 2, 3].map((ring) => (
        <polygon
          key={ring}
          points={AXES.map((_, i) => pt(i, ring).join(",")).join(" ")}
          fill="none"
          stroke="var(--border)"
          strokeWidth="1"
        />
      ))}
      {AXES.map((_, i) => {
        const [x, y] = pt(i, 3);
        return (
          <line
            key={i}
            x1={C}
            y1={C}
            x2={x}
            y2={y}
            stroke="var(--border)"
            strokeWidth="1"
          />
        );
      })}
      <motion.polygon
        points={poly}
        fill="var(--danger)"
        fillOpacity="0.16"
        stroke="var(--danger)"
        strokeWidth="2"
        strokeLinejoin="round"
        initial={false}
        animate={{ points: poly }}
        transition={{ type: "spring", stiffness: 120, damping: 18 }}
      />
      {AXES.map((a, i) => {
        const [x, y] = pt(i, 3.55);
        return (
          <text
            key={a}
            x={x}
            y={y}
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize="10.5"
            className="mono"
            fill={scores[a] ? "var(--text)" : "var(--muted)"}
          >
            {t(`lab.axis.${a}`)}
          </text>
        );
      })}
    </svg>
  );
}
