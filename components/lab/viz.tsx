"use client";

import { motion } from "motion/react";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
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

/* ---------------- Body map: realistic 3D anatomy ---------------- */

type Layer = "muscles" | "organs";
type Pin = { organ: Organ; sev: Severity; text: string };

const Anatomy3D = dynamic(() => import("./Anatomy3D"), {
  ssr: false,
  loading: () => (
    <div className="h-full w-full animate-pulse rounded-2xl bg-subtle" />
  ),
});

export function BodyMap({ findings }: { findings: Finding[] }) {
  const { t } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  const [onScreen, setOnScreen] = useState(false);
  const [picked, setPicked] = useState<Organ | null>(null);
  const [choice, setChoice] = useState<Layer | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => setOnScreen(!!e?.isIntersecting),
      { rootMargin: "200px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const hot = useMemo(() => {
    const m = new Map<Organ, Severity>();
    for (const f of findings)
      for (const o of f.organs)
        if (!m.has(o) || RANK[f.severity] > RANK[m.get(o)!])
          m.set(o, f.severity);
    return m;
  }, [findings]);
  const list = [...hot.entries()].sort((a, b) => RANK[b[1]] - RANK[a[1]]);
  // With risks to show, open straight onto the organs; the user can switch back.
  const layer: Layer = choice ?? (hot.size ? "organs" : "muscles");
  const pins: Pin[] = list
    .filter(([o]) => o !== "blood")
    .slice(0, 4)
    .map(([organ, sev]) => ({
      organ,
      sev,
      text: `${t(`lab.organ.${organ}`)} · ${t(`lab.sev.${sev}`)}`,
    }));
  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,1.6fr)_1fr]">
      <div
        ref={box}
        className="relative h-[520px] overflow-hidden rounded-2xl sm:h-[620px] bg-[radial-gradient(70%_60%_at_50%_40%,rgb(124_58_237/0.18),transparent_70%),#07070b]"
        data-testid="anatomy-3d"
      >
        {onScreen && (
          <Anatomy3D
            hot={hot}
            layer={layer}
            pins={pins}
            active={onScreen}
            loadingLabel={t("lab.anatomyLoading")}
            onPick={setPicked}
          />
        )}
        <div
          className="absolute start-3 top-3 z-10 flex rounded-full border border-white/15 bg-black/55 p-1"
          role="radiogroup"
          aria-label={t("lab.layer.label")}
        >
          {(["muscles", "organs"] as const).map((x) => (
            <button
              key={x}
              type="button"
              role="radio"
              aria-checked={layer === x}
              onClick={() => setChoice(x)}
              className={`min-h-9 rounded-full px-3.5 text-xs font-semibold transition-colors ${layer === x ? "bg-white text-[#0b0b10]" : "text-white/75 hover:text-white"}`}
              data-testid={`layer-${x}`}
            >
              {t(`lab.layer.${x}`)}
            </button>
          ))}
        </div>
        <p className="pointer-events-none absolute bottom-2 start-3 end-3 text-[0.62rem] leading-snug text-white/45">
          {t("lab.anatomyCredit")}
        </p>
      </div>
      <div>
        <p className="text-xs text-muted">{t("lab.anatomyHelp")}</p>
        {picked && (
          <p className="mt-3 rounded-xl bg-subtle px-3 py-2 text-sm">
            <span className="font-semibold">{t(`lab.organ.${picked}`)}</span> ·{" "}
            {hot.get(picked)
              ? t(`lab.sev.${hot.get(picked)!}`)
              : t("lab.sev.none")}
          </p>
        )}
        <ul className="mt-3 space-y-2 text-sm">
          {list.length === 0 && (
            <li className="text-muted">{t("lab.noFindings")}</li>
          )}
          {list.map(([o, sev]) => (
            <li
              key={o}
              className="flex items-center justify-between gap-3 border-b border-border pb-2"
            >
              <span className="flex items-center gap-2 font-medium">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ background: SEV_COLOR[sev] }}
                />
                {t(`lab.organ.${o}`)}
              </span>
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
