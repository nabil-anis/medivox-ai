/**
 * Prepares text for the browser's speech synthesis so drug names, units and
 * symbols are read correctly. Urdu voices usually cannot read Latin script, so
 * common drug names are spelled in Urdu script for them.
 */
import type { Lang } from "./i18n";

/** Drug names spelled for Urdu text-to-speech (as pronounced in Pakistan). */
export const DRUG_NAMES_UR: Record<string, string> = {
  acetaminophen: "ایسیٹامینوفین",
  paracetamol: "پیراسیٹامول",
  panadol: "پیناڈول",
  warfarin: "وارفرین",
  coumadin: "کومادین",
  ibuprofen: "آئبوپروفین",
  aspirin: "اسپرین",
  amoxicillin: "اموکسی سلن",
  clavulanate: "کلاوولینیٹ",
  augmentin: "آگمینٹن",
  metformin: "میٹفارمن",
  amlodipine: "ایملوڈیپین",
  atorvastatin: "اٹورواسٹیٹن",
  simvastatin: "سمواسٹیٹن",
  omeprazole: "اومیپرازول",
  esomeprazole: "ایسومیپرازول",
  ciprofloxacin: "سپروفلوکساسن",
  azithromycin: "ایزیتھرومائسن",
  clarithromycin: "کلیریتھرومائسن",
  metronidazole: "میٹرونیڈازول",
  losartan: "لوسارٹن",
  lisinopril: "لائسینوپرل",
  insulin: "انسولین",
  diclofenac: "ڈائیکلوفینک",
  naproxen: "نیپروکسن",
  caffeine: "کیفین",
  albuterol: "البیوٹرول",
  salbutamol: "سالبیوٹامول",
  prednisolone: "پریڈنیسولون",
  levothyroxine: "لیوو تھائروکسین",
  clopidogrel: "کلوپیڈوگریل",
  sertraline: "سرٹرالین",
  fluoxetine: "فلوکسیٹین",
  cetirizine: "سیٹیریزین",
  loratadine: "لوراٹاڈین",
  ranitidine: "رینیٹیڈین",
  famotidine: "فیموٹیڈین",
  "st. john's wort": "سینٹ جانز ورٹ",
  grapefruit: "گریپ فروٹ",
};

/** Units and symbols spoken out in full. */
const UNITS: Record<Lang, [RegExp, string][]> = {
  en: [
    [/(\d)\s?mg\b/gi, "$1 milligrams"],
    [/(\d)\s?mcg\b/gi, "$1 micrograms"],
    [/(\d)\s?ml\b/gi, "$1 millilitres"],
    [/(\d)\s?g\b/g, "$1 grams"],
    [/(\d)\s?Hz\b/g, "$1 hertz"],
    [/(\d)\s?dBFS\b/g, "$1 decibels"],
    [/(\d)\s?dB\b/g, "$1 decibels"],
    [/(\d)\s?%/g, "$1 percent"],
    [/\bF0\b/g, "F zero"],
    [/\bHNR\b/g, "H N R"],
    [/\bINR\b/g, "I N R"],
    [/\bNSAIDs?\b/g, "N saids"],
    [/±/g, "plus or minus "],
    [/≈/g, "about "],
  ],
  ur: [
    [/(\d)\s?mg\b/gi, "$1 ملی گرام"],
    [/(\d)\s?ml\b/gi, "$1 ملی لیٹر"],
    [/(\d)\s?Hz\b/g, "$1 ہرٹز"],
    [/(\d)\s?dBFS\b/g, "$1 ڈیسی بیل"],
    [/(\d)\s?dB\b/g, "$1 ڈیسی بیل"],
    [/(\d)\s?%/g, "$1 فیصد"],
    [/\bF0\b/g, "ایف زیرو"],
    [/\bHNR\b/g, "ایچ این آر"],
    [/\bINR\b/g, "آئی این آر"],
    [/\bAI\b/g, "اے آئی"],
    [/±/g, "جمع یا تفریق "],
    [/≈/g, "تقریباً "],
  ],
};

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function prepareForSpeech(text: string, lang: Lang): string {
  let out = text
    .replace(/[*_`#>]/g, "") // Markdown symbols
    .replace(/\[(.*?)\]\(.*?\)/g, "$1") // links: keep the text
    .replace(/https?:\/\/\S+/g, "");
  for (const [re, rep] of UNITS[lang]) out = out.replace(re, rep);
  if (lang === "ur") {
    for (const [latin, urdu] of Object.entries(DRUG_NAMES_UR)) {
      out = out.replace(new RegExp(`\\b${escapeRe(latin)}\\b`, "gi"), urdu);
    }
  }
  return out.replace(/\s+/g, " ").trim();
}
