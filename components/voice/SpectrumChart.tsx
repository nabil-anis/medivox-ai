"use client";

import type { Spectrum } from "@/lib/audio/fft";
import { useI18n } from "@/lib/i18n/I18nProvider";

/** SVG line chart of the averaged spectrum with harmonics (k × F0) marked. Frequency axis stays left-to-right in both languages. */
export function SpectrumChart({ spectrum }: { spectrum: Spectrum }) {
  const { t } = useI18n();
  const W = 640;
  const H = 200;
  const pad = { l: 40, r: 10, t: 10, b: 28 };
  const maxHz = spectrum.freqs[spectrum.freqs.length - 1] ?? 4000;
  const minDb = -80;
  const x = (f: number) => pad.l + (f / maxHz) * (W - pad.l - pad.r);
  const y = (db: number) => pad.t + (Math.min(0, Math.max(minDb, db)) / minDb) * (H - pad.t - pad.b);
  const path = spectrum.freqs.map((f, i) => `${i === 0 ? "M" : "L"}${x(f).toFixed(1)},${y(spectrum.db[i]!).toFixed(1)}`).join(" ");
  const ticks = [0, 1000, 2000, 3000, 4000].filter((tk) => tk <= maxHz);
  const first = spectrum.harmonics[0];
  return (
    <figure dir="ltr">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full"
        role="img"
        aria-label={t("voice.spectrum", { hz: Math.round(maxHz), f0: first ? first.toFixed(0) : "?" })}
      >
        <rect x={pad.l} y={pad.t} width={W - pad.l - pad.r} height={H - pad.t - pad.b} fill="var(--bg)" rx="6" />
        {[0, -20, -40, -60, -80].map((d) => (
          <g key={d}>
            <line x1={pad.l} x2={W - pad.r} y1={y(d)} y2={y(d)} stroke="var(--border)" strokeWidth="1" />
            <text x={pad.l - 6} y={y(d) + 4} textAnchor="end" fontSize="10" fill="var(--muted)">
              {d}
            </text>
          </g>
        ))}
        {spectrum.harmonics.map((h, i) => (
          <line key={h} x1={x(h)} x2={x(h)} y1={pad.t} y2={H - pad.b} stroke="var(--accent-ink)" strokeWidth={i === 0 ? 1.6 : 1} strokeDasharray="3 3" opacity={i === 0 ? 0.9 : 0.45} />
        ))}
        <path d={path} fill="none" stroke="var(--text)" strokeWidth="1.4" />
        {ticks.map((tk) => (
          <text key={tk} x={x(tk)} y={H - 10} textAnchor="middle" fontSize="10" fill="var(--muted)">
            {tk === 0 ? "0" : `${tk / 1000}k`}
          </text>
        ))}
        <text x={W - pad.r} y={H - 10} textAnchor="end" fontSize="10" fill="var(--muted)">
          Hz
        </text>
      </svg>
      <figcaption className="mt-1 text-xs text-muted" dir="auto">{t("voice.spectrumCaption")}</figcaption>
    </figure>
  );
}
