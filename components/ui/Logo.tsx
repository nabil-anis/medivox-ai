"use client";

import { useI18n } from "@/lib/i18n/I18nProvider";

/** MediVox's mark: an ember point with one sound ring around it (Noor's voice). */
export function LogoMark({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <circle cx="16" cy="16" r="14.5" fill="none" stroke="currentColor" strokeWidth="1.6" opacity="0.9" />
      <circle cx="16" cy="16" r="7" fill="#FF5B14" />
    </svg>
  );
}

export function Logo() {
  const { t } = useI18n();
  return (
    <span className="flex items-center gap-2" lang="en">
      <LogoMark />
      <span className="text-[1.08rem] font-semibold tracking-[-0.02em]">{t("app.shortName")}</span>
    </span>
  );
}
