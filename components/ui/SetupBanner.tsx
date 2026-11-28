"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { InfoIcon } from "./icons";

let healthRequest: Promise<{ configured: boolean }> | null = null;
function getHealth() {
  healthRequest ??= fetch("/api/health", { cache: "no-store" }).then((r) => r.json() as Promise<{ configured: boolean }>);
  return healthRequest;
}

/** Shows a clear setup message when the server has no Gemini key, instead of failing later. */
export function SetupBanner() {
  const { t } = useI18n();
  const [configured, setConfigured] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    getHealth()
      .then((d) => alive && setConfigured(d.configured))
      .catch(() => alive && setConfigured(null));
    return () => {
      alive = false;
    };
  }, []);
  if (configured !== false) return null;
  return (
    <div role="status" data-testid="setup-banner" className="mb-4 flex items-start gap-3 rounded-2xl border border-warn/50 bg-warn/10 px-4 py-3 text-sm">
      <InfoIcon className="mt-0.5 shrink-0 text-warn" />
      <div>
        <p className="font-medium">{t("setup.title")}</p>
        <p className="mt-1 text-muted">{t("setup.body")}</p>
      </div>
    </div>
  );
}
