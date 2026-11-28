import { en, type MessageKey } from "./en";
import { ur } from "./ur";

export type Lang = "en" | "ur";
export const LANGS: Lang[] = ["en", "ur"];
export const LANG_COOKIE = "medivox-lang";
export const DICTS: Record<Lang, Record<MessageKey, string>> = { en, ur };
export type { MessageKey };

export type Vars = Record<string, string | number>;

/** Look up a string and fill in {placeholders}. Pure, so it works on the server, in tests and on canvas. */
export function translate(lang: Lang, key: MessageKey, vars?: Vars): string {
  const template = DICTS[lang][key] ?? en[key] ?? key;
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m));
}

export function isLang(v: unknown): v is Lang {
  return v === "en" || v === "ur";
}

export function dirFor(lang: Lang): "ltr" | "rtl" {
  return lang === "ur" ? "rtl" : "ltr";
}

/** Format a date for the current language (Urdu uses Western digits, which are standard in Pakistan for dates). */
export function formatDate(lang: Lang, ms: number, withTime = false): string {
  const locale = lang === "ur" ? "ur-PK-u-nu-latn" : "en-GB";
  return new Intl.DateTimeFormat(locale, withTime ? { dateStyle: "medium", timeStyle: "short" } : { dateStyle: "medium" }).format(ms);
}
