"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { downloadJson } from "@/lib/client/download";
import { makeDemoProfile } from "@/lib/demo";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { speak } from "@/lib/speech";
import { addProfile, deleteProfile, exportProfiles, importProfiles, updateSettings } from "@/lib/store/ops";
import { exportFileSchema } from "@/lib/store/schema";
import { deleteAllData, disableEncryption, enableEncryption, update, useActiveProfile, useData, useStore } from "@/lib/store/store";
import { replayTour } from "../tour/Tour";
import { setTheme, useTheme } from "../ui/ThemeToggle";
import { useToast } from "../ui/Toast";
import { DownloadIcon, FileIcon, LockIcon, SparkIcon, TrashIcon, UploadIcon, VolumeIcon } from "../ui/icons";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <h2 className="mb-3 font-serif text-lg font-semibold">{title}</h2>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function Switch({ checked, onChange, label, help, id }: { checked: boolean; onChange: (v: boolean) => void; label: string; help?: string; id: string }) {
  const { t } = useI18n();
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <p id={`${id}-label`} className="font-medium">
          {label}
        </p>
        {help && (
          <p id={`${id}-help`} className="text-sm text-muted">
            {help}
          </p>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-label`}
        aria-describedby={help ? `${id}-help` : undefined}
        onClick={() => onChange(!checked)}
        className={`relative h-8 w-14 shrink-0 rounded-full border transition-colors ${checked ? "border-accent bg-accent" : "border-border bg-subtle"}`}
        data-testid={id}
      >
        <span className={`absolute top-1 h-6 w-6 rounded-full bg-card shadow transition-transform ${checked ? "translate-x-7 rtl:-translate-x-7" : "translate-x-1 rtl:-translate-x-1"} start-0`} />
        <span className="sr-only">{checked ? t("common.on") : t("common.off")}</span>
      </button>
    </div>
  );
}

const btn = "flex min-h-11 items-center gap-2 rounded-xl border border-border px-4 text-sm hover:border-accent";

export function SettingsPage() {
  const { t, lang, setLang } = useI18n();
  const data = useData();
  const store = useStore();
  const profile = useActiveProfile();
  const toast = useToast();
  const theme = useTheme();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pass, setPass] = useState("");
  const [pass2, setPass2] = useState("");
  const [passError, setPassError] = useState<string | null>(null);
  const encrypted = store.status === "ready" && store.encrypted;
  const demo = data.profiles.find((p) => p.demo);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-[760px] space-y-5 px-4 py-6 sm:px-6">
        <h1 className="font-serif text-3xl font-medium tracking-tight">{t("settings.title")}</h1>

        <Section title={t("settings.language")}>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={t("settings.language")}>
            {(["en", "ur"] as const).map((l) => (
              <button key={l} type="button" role="radio" aria-checked={lang === l} onClick={() => setLang(l)} lang={l} className={`min-h-12 rounded-xl border text-base ${lang === l ? "border-accent bg-accent/10 font-medium" : "border-border"}`}>
                {l === "en" ? "English" : "اردو"}
              </button>
            ))}
          </div>
        </Section>

        <Section title={t("settings.theme")}>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={t("settings.theme")}>
            {(["light", "dark"] as const).map((th) => (
              <button key={th} type="button" role="radio" aria-checked={theme === th} onClick={() => setTheme(th)} className={`min-h-12 rounded-xl border ${theme === th ? "border-accent bg-accent/10 font-medium" : "border-border"}`}>
                {t(th === "light" ? "theme.light" : "theme.dark")}
              </button>
            ))}
          </div>
        </Section>

        <Section title={t("settings.readAloud")}>
          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="speech-rate" className="sr-only">
              {t("settings.readAloud")}
            </label>
            <input
              id="speech-rate"
              type="range"
              min={0.5}
              max={1.5}
              step={0.1}
              value={data.settings.speechRate}
              onChange={(e) => update((d) => updateSettings(d, { speechRate: Number(e.target.value) }))}
              className="h-11 w-56 accent-[var(--accent)]"
              aria-valuetext={`${data.settings.speechRate.toFixed(1)}×`}
            />
            <span className="latin w-12 tabular-nums text-muted">{data.settings.speechRate.toFixed(1)}×</span>
            <button type="button" className={btn} onClick={() => void speak(t("settings.readAloudSample"), lang, data.settings.speechRate)}>
              <VolumeIcon size={16} /> {t("settings.readAloudTest")}
            </button>
          </div>
        </Section>

        <Section title={t("nav.voice")}>
          <Switch id="trend-alerts" checked={data.settings.trendAlerts} onChange={(v) => update((d) => updateSettings(d, { trendAlerts: v }))} label={t("settings.trendAlerts")} help={t("settings.trendAlertsHelp")} />
        </Section>

        <Section title={t("settings.privacyData")}>
          <p className="text-sm text-muted">{t("settings.storage")}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btn} onClick={() => downloadJson(exportProfiles(data), `medivox-export-${new Date().toISOString().slice(0, 10)}.json`)} data-testid="export-all">
              <DownloadIcon size={16} /> {t("settings.export")}
            </button>
            <button type="button" className={btn} onClick={() => fileRef.current?.click()}>
              <UploadIcon size={16} /> {t("settings.import")}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              tabIndex={-1}
              aria-label={t("settings.import")}
              data-testid="import-input"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file || file.size > 5_000_000) return toast.show(t("settings.importFailed"));
                try {
                  const parsed = exportFileSchema.safeParse(JSON.parse(await file.text()));
                  if (!parsed.success) return toast.show(t("settings.importFailed"));
                  let added = 0;
                  update((d) => {
                    const r = importProfiles(d, parsed.data);
                    added = r.added;
                    return r.data;
                  });
                  toast.show(t("settings.importDone", { n: added }));
                } catch {
                  toast.show(t("settings.importFailed"));
                }
              }}
            />
            <Link href="/report" className={btn}>
              <FileIcon size={16} /> {t("settings.report")}
            </Link>
          </div>
          <p className="text-xs text-muted">{t("settings.importMode")}</p>
          <p className="text-xs text-muted">{t("settings.reportHelp", { name: profile.name })}</p>
        </Section>

        <Section title={t("settings.encryption")}>
          <p className="text-sm text-muted">{t("settings.encryptionHelp")}</p>
          {encrypted ? (
            <div className="flex flex-wrap items-center gap-3">
              <p className="flex items-center gap-2 text-sm font-medium">
                <LockIcon size={16} className="text-ok" /> {t("settings.encryptedNow")}
              </p>
              <button type="button" className={btn} onClick={() => void disableEncryption()}>
                {t("settings.encryptOff")}
              </button>
            </div>
          ) : (
            <form
              className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]"
              onSubmit={async (e) => {
                e.preventDefault();
                if (pass.length < 8) return setPassError(t("settings.passphraseShort"));
                if (pass !== pass2) return setPassError(t("settings.passphraseMismatch"));
                setPassError(null);
                await enableEncryption(pass);
                setPass("");
                setPass2("");
                toast.show(t("settings.encryptedNow"));
              }}
            >
              <label className="sr-only" htmlFor="pass1">
                {t("settings.passphrase")}
              </label>
              <input id="pass1" type="password" autoComplete="new-password" placeholder={t("settings.passphrase")} value={pass} onChange={(e) => setPass(e.target.value)} className="min-h-11 rounded-xl border border-border bg-bg px-3 outline-none focus:border-accent" />
              <label className="sr-only" htmlFor="pass2">
                {t("settings.passphraseRepeat")}
              </label>
              <input id="pass2" type="password" autoComplete="new-password" placeholder={t("settings.passphraseRepeat")} value={pass2} onChange={(e) => setPass2(e.target.value)} className="min-h-11 rounded-xl border border-border bg-bg px-3 outline-none focus:border-accent" />
              <button type="submit" className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-medium text-on-accent hover:bg-accent-hover">
                <LockIcon size={16} /> {t("settings.encryptOn")}
              </button>
              {passError && (
                <p className="text-sm text-danger sm:col-span-3" role="alert">
                  {passError}
                </p>
              )}
            </form>
          )}
        </Section>

        <Section title={t("settings.demo")}>
          <p className="text-sm text-muted">{t("settings.demoHelp")}</p>
          <div className="flex flex-wrap gap-2">
            {demo ? (
              <button type="button" className={btn} onClick={() => update((d) => deleteProfile(d, demo.id))}>
                {t("settings.demoRemove")}
              </button>
            ) : (
              <button type="button" className={btn} onClick={() => update((d) => addProfile(d, makeDemoProfile(lang)))} data-testid="demo-add">
                <SparkIcon size={16} /> {t("settings.demoAdd")}
              </button>
            )}
            <button type="button" className={btn} onClick={replayTour} data-testid="replay-tour">
              {t("settings.tour")}
            </button>
          </div>
        </Section>

        <Section title={t("settings.deleteAll")}>
          <button
            type="button"
            className="flex min-h-12 items-center gap-2 rounded-xl border border-danger/50 px-4 text-sm font-medium text-danger hover:bg-danger/5"
            onClick={() => {
              if (!window.confirm(t("settings.deleteAllConfirm"))) return;
              deleteAllData(t("profile.defaultName"));
              toast.show(t("settings.deleteAllDone"));
            }}
            data-testid="delete-all"
          >
            <TrashIcon size={16} /> {t("settings.deleteAll")}
          </button>
        </Section>
      </div>
    </div>
  );
}
