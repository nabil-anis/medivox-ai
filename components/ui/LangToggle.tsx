"use client";

import { useI18n } from "@/lib/i18n/I18nProvider";
import { GlobeIcon } from "./icons";

/** One tap switches English ⇄ Urdu. The label is written in the other language so it is recognisable. */
export function LangToggle({ className = "" }: { className?: string }) {
  const { lang, setLang, t } = useI18n();
  const other = lang === "en" ? "ur" : "en";
  return (
    <button
      type="button"
      onClick={() => setLang(other)}
      lang={other}
      className={`flex min-h-11 items-center gap-2 rounded-xl border border-border bg-card px-3 text-sm font-medium hover:border-accent ${className}`}
      aria-label={t("lang.switchLabel")}
      data-tour="lang"
    >
      <GlobeIcon size={17} className="text-muted" />
      <span className={other === "ur" ? "text-base leading-none" : ""}>{t("lang.toggle")}</span>
    </button>
  );
}
