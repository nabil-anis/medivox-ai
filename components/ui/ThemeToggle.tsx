"use client";

import { useSyncExternalStore } from "react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { MoonIcon, SunIcon } from "./icons";

type Theme = "light" | "dark";

function subscribe(cb: () => void) {
  const obs = new MutationObserver(cb);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => obs.disconnect();
}

export function useTheme(): Theme {
  return useSyncExternalStore(
    subscribe,
    () => (document.documentElement.dataset.theme === "dark" ? "dark" : "light"),
    () => "light",
  );
}

export function setTheme(next: Theme) {
  document.documentElement.dataset.theme = next;
  try {
    localStorage.setItem("medivox.theme", next);
  } catch {
    // ignore
  }
}

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const theme = useTheme();
  const { t } = useI18n();
  const next: Theme = theme === "dark" ? "light" : "dark";
  const label = t(next === "dark" ? "theme.dark" : "theme.light");
  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      className={`flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm text-muted hover:bg-card hover:text-text ${compact ? "w-11 justify-center px-0" : ""}`}
      aria-label={t("theme.switchTo", { theme: label })}
    >
      {theme === "dark" ? <SunIcon /> : <MoonIcon />}
      {!compact && <span>{label}</span>}
    </button>
  );
}
