"use client";

import type { Lang } from "./i18n";

/** Draws the pharmacist summary card (1080 × 1350 PNG). Canvas handles Urdu shaping and right-to-left text. */
export interface CardContent {
  lang: Lang;
  title: string;
  headline: string;
  medicinesLabel: string;
  medicines: string[];
  riskLine: string;
  riskLevel: "severe" | "moderate" | "mild" | "unknown" | "none";
  questionsLabel: string;
  questions: string[];
  disclaimer: string;
  footer: string;
}

const W = 1080;
const H = 1350;
const PAD = 80;

const RISK_COLOURS: Record<CardContent["riskLevel"], { bg: string; fg: string; icon: string }> = {
  severe: { bg: "#F6DDD6", fg: "#8E2F1D", icon: "!!" },
  moderate: { bg: "#F5E6C8", fg: "#6E4708", icon: "!" },
  mild: { bg: "#DDEADD", fg: "#2F5733", icon: "i" },
  unknown: { bg: "#ECE9E1", fg: "#4A4842", icon: "?" },
  none: { bg: "#ECE9E1", fg: "#4A4842", icon: "–" },
};

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

export async function drawShareCard(c: CardContent): Promise<Blob> {
  const urdu = c.lang === "ur";
  const sans = urdu ? '"Noto Sans Arabic", "Segoe UI", Tahoma, sans-serif' : "Inter, system-ui, sans-serif";
  const serif = urdu ? '"Noto Naskh Arabic", "Noto Sans Arabic", serif' : '"Source Serif 4", Georgia, serif';
  const lh = urdu ? 1.7 : 1.35;
  if (document.fonts?.ready) await document.fonts.ready;

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.direction = urdu ? "rtl" : "ltr";
  ctx.textAlign = urdu ? "right" : "left";
  const x0 = urdu ? W - PAD : PAD;
  const maxW = W - PAD * 2;

  ctx.fillStyle = "#FAF9F5";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#D97757";
  ctx.fillRect(0, 0, W, 18);

  let y = 120;
  const text = (s: string, size: number, font: string, color: string, weight = "400") => {
    ctx.font = `${weight} ${size}px ${font}`;
    ctx.fillStyle = color;
    for (const line of wrap(ctx, s, maxW)) {
      ctx.fillText(line, x0, y);
      y += size * lh;
    }
  };

  text(c.title, 60, serif, "#1F1E1D", "600");
  if (c.headline) {
    y += 6;
    text(c.headline, 32, sans, "#3A3935");
  }
  y += 24;

  // Risk badge: colour plus a symbol and words, never colour alone.
  const r = RISK_COLOURS[c.riskLevel];
  ctx.font = `600 34px ${sans}`;
  const badgeText = `${r.icon}  ${c.riskLine}`;
  const bw = Math.min(maxW, ctx.measureText(badgeText).width + 56);
  const bh = urdu ? 92 : 72;
  ctx.fillStyle = r.bg;
  ctx.beginPath();
  ctx.roundRect(urdu ? W - PAD - bw : PAD, y - 50, bw, bh, 18);
  ctx.fill();
  ctx.fillStyle = r.fg;
  ctx.fillText(badgeText, urdu ? W - PAD - 28 : PAD + 28, y + (urdu ? 6 : -2));
  y += bh + 30;

  text(c.medicinesLabel, 30, sans, "#6B6963", "600");
  ctx.font = `400 34px Inter, system-ui, sans-serif`;
  for (const m of c.medicines) {
    ctx.fillStyle = "#1F1E1D";
    const bullet = urdu ? `${m} •` : `• ${m}`;
    ctx.fillText(bullet, x0, y);
    y += 50;
  }
  y += 24;

  text(c.questionsLabel, 30, sans, "#6B6963", "600");
  c.questions.forEach((q, i) => {
    // In Urdu, a right-to-left mark keeps the number on the right even when the question starts with a Latin drug name.
    text(urdu ? `${i + 1}.\u200F ${q}` : `${i + 1}. ${q}`, 32, sans, "#1F1E1D");
    y += 6;
  });

  // Footer
  ctx.font = `400 24px ${sans}`;
  ctx.fillStyle = "#6B6963";
  const footLines = wrap(ctx, c.disclaimer, maxW);
  let fy = H - 70 - (footLines.length - 1) * 24 * lh;
  ctx.fillStyle = "#E3E0D6";
  ctx.fillRect(PAD, fy - 60, maxW, 2);
  ctx.fillStyle = "#6B6963";
  for (const line of footLines) {
    ctx.fillText(line, x0, fy);
    fy += 24 * lh;
  }
  ctx.font = `600 24px ${sans}`;
  ctx.fillStyle = "#A9492B";
  ctx.fillText(c.footer, x0, H - 30);

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob failed"))), "image/png"));
}
