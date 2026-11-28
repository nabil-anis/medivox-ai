"use client";

import Link from "next/link";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { WifiOffIcon } from "../ui/icons";

export function OfflinePage() {
  const { t } = useI18n();
  return (
    <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
      <WifiOffIcon size={36} className="text-muted" />
      <h1 className="mt-3 font-serif text-2xl font-semibold">{t("offline.title")}</h1>
      <p className="mt-2 max-w-sm text-muted">{t("offline.body")}</p>
      <Link href="/" className="mt-4 flex min-h-11 items-center rounded-xl bg-accent px-5 text-sm font-medium text-on-accent">
        {t("offline.home")}
      </Link>
    </div>
  );
}
