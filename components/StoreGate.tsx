"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { deleteAllData, initStore, unlock, useStore } from "@/lib/store/store";
import { LockIcon } from "./ui/icons";

/** Loads local data on the client, and asks for the passphrase when data is encrypted. */
export function StoreGate({ children }: { children: React.ReactNode }) {
  const state = useStore();
  const { t } = useI18n();

  useEffect(() => {
    initStore(t("profile.defaultName"));
  }, [t]);

  if (state.status === "locked") return <LockScreen />;
  return <>{children}</>;
}

function LockScreen() {
  const { t } = useI18n();
  const [pass, setPass] = useState("");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <main className="flex h-full items-center justify-center px-4">
      <form
        className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 shadow-soft"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          const ok = await unlock(pass);
          setBusy(false);
          setError(!ok);
        }}
      >
        <div className="flex items-center gap-2.5">
          <LockIcon className="text-accent-ink" />
          <h1 className="font-serif text-xl font-semibold">{t("lock.title")}</h1>
        </div>
        <p className="mt-2 text-sm text-muted">{t("lock.body")}</p>
        <label htmlFor="unlock-pass" className="mt-4 block text-sm font-medium">
          {t("settings.passphrase")}
        </label>
        <input
          id="unlock-pass"
          type="password"
          autoComplete="current-password"
          value={pass}
          onChange={(e) => setPass(e.target.value)}
          className="mt-1 min-h-11 w-full rounded-xl border border-border bg-bg px-3 outline-none focus:border-accent"
          aria-invalid={error || undefined}
          autoFocus
        />
        {error && (
          <p className="mt-2 text-sm text-danger" role="alert">
            {t("lock.wrong")}
          </p>
        )}
        <button type="submit" disabled={busy || !pass} className="mt-4 min-h-11 w-full rounded-xl bg-accent font-medium text-on-accent hover:bg-accent-hover disabled:opacity-50">
          {t("lock.unlock")}
        </button>
        <button
          type="button"
          className="mt-3 min-h-11 w-full text-sm text-muted underline-offset-2 hover:text-danger hover:underline"
          onClick={() => {
            if (window.confirm(t("settings.deleteAllConfirm"))) deleteAllData(t("profile.defaultName"));
          }}
        >
          {t("lock.forgot")}
        </button>
      </form>
    </main>
  );
}
