"use client";

import { useI18n } from "@/lib/i18n/I18nProvider";

/** MediVox's mark: Noor's two-tone capsule. */
export function LogoMark({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <g transform="rotate(-35 16 16)">
        <rect x="9.5" y="2.5" width="13" height="27" rx="6.5" fill="#E6EFED" stroke="#0A3D38" strokeWidth="1.2" />
        <path d="M9.5 9a6.5 6.5 0 0 1 13 0v7h-13z" fill="#0D9488" />
        <path d="M12 7.5a4 3 0 0 1 4-3" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" fill="none" opacity="0.7" />
      </g>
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
