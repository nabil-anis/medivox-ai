"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { downloadJson } from "@/lib/client/download";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { LIMITS } from "@/lib/limits";
import { addProfile, deleteProfile, exportProfiles, newProfile, restoreProfile, setActiveProfile, updateProfile } from "@/lib/store/ops";
import { AGE_GROUPS, type AgeGroup, type Profile } from "@/lib/store/schema";
import { update, useData } from "@/lib/store/store";
import { useToast } from "../ui/Toast";
import { CheckIcon, CloseIcon, DownloadIcon, PlusIcon, TrashIcon } from "../ui/icons";
import { Avatar } from "./ProfileSwitcher";

const field = "min-h-11 w-full rounded-xl border border-border bg-bg px-3 outline-none focus:border-accent";

function ProfileForm({ initial, onSave, onCancel }: { initial?: Profile; onSave: (v: { name: string; ageGroup: AgeGroup; medicines: string[] }) => void; onCancel: () => void }) {
  const { t } = useI18n();
  const [name, setName] = useState(initial?.name ?? "");
  const [age, setAge] = useState<AgeGroup>(initial?.ageGroup ?? "adult");
  const [meds, setMeds] = useState<string[]>(initial?.medicines ?? []);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const idp = initial?.id ?? "new";

  const addMed = () => {
    const v = draft.trim();
    if (!v || meds.length >= 20 || v.length > LIMITS.medicineNameChars) return;
    if (!meds.some((m) => m.toLowerCase() === v.toLowerCase())) setMeds([...meds, v]);
    setDraft("");
  };

  return (
    <form
      className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-soft"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return setError(t("profile.nameRequired"));
        onSave({ name: name.trim().slice(0, 40), ageGroup: age, medicines: meds });
      }}
      data-testid="profile-form"
    >
      <div>
        <label htmlFor={`pname-${idp}`} className="mb-1 block text-sm font-medium">
          {t("profile.name")}
        </label>
        <input id={`pname-${idp}`} value={name} onChange={(e) => setName(e.target.value)} maxLength={40} className={field} dir="auto" aria-invalid={!!error || undefined} autoFocus />
        {error && (
          <p className="mt-1 text-sm text-danger" role="alert">
            {error}
          </p>
        )}
      </div>
      <fieldset>
        <legend className="mb-1 text-sm font-medium">{t("profile.ageGroup")}</legend>
        <div className="grid grid-cols-2 gap-2">
          {AGE_GROUPS.map((g) => (
            <label key={g} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-3 text-sm ${age === g ? "border-accent bg-accent/10" : "border-border"}`}>
              <input type="radio" name={`age-${idp}`} value={g} checked={age === g} onChange={() => setAge(g)} className="accent-[var(--accent)]" />
              {t(`profile.age.${g}`)}
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor={`pmed-${idp}`} className="mb-1 block text-sm font-medium">
          {t("profile.medicines")}
        </label>
        <p className="mb-1.5 text-xs text-muted">{t("profile.medicinesHelp")}</p>
        <div className="flex flex-wrap gap-1.5">
          {meds.map((m) => (
            <span key={m} className="flex items-center gap-1 rounded-full bg-accent/15 py-0.5 pe-0.5 ps-3 text-sm">
              <span className="latin">{m}</span>
              <button type="button" onClick={() => setMeds(meds.filter((x) => x !== m))} className="flex h-9 w-9 items-center justify-center rounded-full text-muted hover:text-text" aria-label={t("med.remove", { name: m })}>
                <CloseIcon size={13} />
              </button>
            </span>
          ))}
        </div>
        <div className="mt-2 flex gap-2">
          <input
            id={`pmed-${idp}`}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addMed();
              }
            }}
            placeholder={t("med.placeholder")}
            className={field}
            dir="ltr"
          />
          <button type="button" onClick={addMed} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border hover:border-accent" aria-label={t("common.add")}>
            <PlusIcon size={17} />
          </button>
        </div>
      </div>
      <div className="flex gap-2 pt-1">
        <button type="submit" className="flex min-h-11 items-center gap-1.5 rounded-xl bg-accent px-5 text-sm font-medium text-on-accent hover:bg-accent-hover">
          <CheckIcon size={16} /> {t("profile.save")}
        </button>
        <button type="button" onClick={onCancel} className="min-h-11 rounded-xl border border-border px-4 text-sm hover:border-accent">
          {t("profile.cancel")}
        </button>
      </div>
    </form>
  );
}

export function ProfilesPage() {
  const { t } = useI18n();
  const data = useData();
  const toast = useToast();
  const [editing, setEditing] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-[760px] px-4 py-6 sm:px-6">
        <h1 className="font-serif text-3xl font-medium tracking-tight">{t("profile.pageTitle")}</h1>
        <p className="mt-1 text-muted">{t("profile.pageIntro")}</p>

        <ul className="mt-6 space-y-3">
          <AnimatePresence initial={false}>
            {data.profiles.map((p, index) => {
              const active = p.id === data.activeProfileId;
              return (
                <motion.li key={p.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.98 }} data-testid="profile-card">
                  {editing === p.id ? (
                    <ProfileForm
                      initial={p}
                      onCancel={() => setEditing(null)}
                      onSave={(v) => {
                        update((d) => updateProfile(d, p.id, v));
                        setEditing(null);
                      }}
                    />
                  ) : (
                    <div className={`rounded-2xl border bg-card p-4 shadow-soft ${active ? "border-accent/60" : "border-border"}`}>
                      <div className="flex items-start gap-3">
                        <Avatar name={p.name} demo={p.demo} size={44} />
                        <div className="min-w-0 flex-1">
                          <p className="flex flex-wrap items-center gap-2 font-medium">
                            {p.name}
                            {active && <span className="rounded-full bg-accent/15 px-2 py-0.5 text-xs text-accent-ink">{t("profile.active")}</span>}
                            {p.demo && <span className="rounded-full border border-dashed border-accent px-2 py-0.5 text-xs text-accent-ink">{t("profile.demoBadge")}</span>}
                          </p>
                          <p className="text-sm text-muted">{t(`profile.age.${p.ageGroup}`)}</p>
                          <p className="mt-0.5 text-xs text-muted">{t("profile.stats", { voice: p.voiceSessions.length, checks: p.checks.length })}</p>
                          {p.medicines.length > 0 && <p className="latin mt-1 truncate text-sm">{p.medicines.join(", ")}</p>}
                        </div>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {!active && (
                          <button type="button" onClick={() => update((d) => setActiveProfile(d, p.id))} className="min-h-11 rounded-xl bg-accent px-4 text-sm font-medium text-on-accent hover:bg-accent-hover">
                            {t("profile.use")}
                          </button>
                        )}
                        <button type="button" onClick={() => setEditing(p.id)} className="min-h-11 rounded-xl border border-border px-4 text-sm hover:border-accent">
                          {t("profile.edit")}
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadJson(exportProfiles(data, [p.id]), `medivox-${p.name.replace(/[^\p{L}\p{N}]+/gu, "-")}.json`)}
                          className="flex min-h-11 items-center gap-1.5 rounded-xl border border-border px-4 text-sm hover:border-accent"
                        >
                          <DownloadIcon size={15} /> {t("profile.export")}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (data.profiles.length <= 1) return toast.show(t("profile.cantDeleteLast"));
                            update((d) => deleteProfile(d, p.id));
                            toast.show(t("profile.deleted", { name: p.name }), { undo: () => update((d) => restoreProfile(d, p, index, active)) });
                          }}
                          className="flex min-h-11 items-center gap-1.5 rounded-xl border border-border px-4 text-sm text-muted hover:border-danger hover:text-danger"
                          aria-label={`${t("profile.delete")}: ${p.name}`}
                        >
                          <TrashIcon size={15} /> {t("profile.delete")}
                        </button>
                      </div>
                    </div>
                  )}
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>

        <div className="mt-4">
          {adding ? (
            <ProfileForm
              onCancel={() => setAdding(false)}
              onSave={(v) => {
                const p = { ...newProfile(v.name, v.ageGroup), medicines: v.medicines };
                update((d) => addProfile(d, p));
                setAdding(false);
              }}
            />
          ) : (
            data.profiles.length < 12 && (
              <button type="button" onClick={() => setAdding(true)} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-border text-sm font-medium hover:border-accent" data-testid="add-profile">
                <PlusIcon /> {t("profile.add")}
              </button>
            )
          )}
        </div>
      </div>
    </div>
  );
}
