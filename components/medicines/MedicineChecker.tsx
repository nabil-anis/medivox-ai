"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { isOffline, isQueueable, postJson } from "@/lib/client/api";
import type { ErrorCode } from "@/lib/errors";
import type { CheckResponse, ResolvedMedicine } from "@/lib/gemini/schemas";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { prepareImage } from "@/lib/image";
import { LIMITS } from "@/lib/limits";
import { guessIngredients } from "@/lib/openfda/brands";
import { addCheck, enqueue, newId } from "@/lib/store/ops";
import type { MedicineCheck } from "@/lib/store/schema";
import { update, useActiveProfile } from "@/lib/store/store";
import { SAMPLE_MEDICINES } from "@/lib/demo";
import { StatusStage } from "../three/StatusStage";
import { ErrorNote } from "../ui/ErrorNote";
import { ResultSkeleton } from "../ui/Skeleton";
import { AlertIcon, CameraIcon, CheckIcon, CloseIcon, PillIcon, PlusIcon, SparkIcon } from "../ui/icons";

type Phase =
  | { name: "input"; error?: ErrorCode | "photoNone" | "photoTooBig" }
  | { name: "resolving"; photo?: boolean }
  | { name: "confirm"; error?: ErrorCode; offline?: boolean }
  | { name: "checking" };

const NAME_RE = /^[\p{L}\p{N}][\p{L}\p{N} .,'()/+%-]*$/u;
const INGREDIENT_RE = /^[\p{L}\p{N}][\p{L}\p{N} .,'()/-]*$/u;

export function MedicineChecker({ onComplete, onCancel }: { onComplete: (checkId: string) => void; onCancel: () => void }) {
  const { t, lang } = useI18n();
  const profile = useActiveProfile();
  const [phase, setPhase] = useState<Phase>({ name: "input" });
  const [names, setNames] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const [inputError, setInputError] = useState<string | null>(null);
  const [resolved, setResolved] = useState<ResolvedMedicine[]>([]);
  /** Ingredients already read from a photo, so those names are not sent again. */
  const [known, setKnown] = useState<Record<string, ResolvedMedicine>>({});
  const headingRef = useRef<HTMLHeadingElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, [phase.name]);

  function validateName(raw: string, list: string[]): string | null {
    const name = raw.trim().replace(/\s+/g, " ");
    if (!name) return "";
    if (name.length > LIMITS.medicineNameChars) return t("med.tooLong", { n: LIMITS.medicineNameChars });
    if (!NAME_RE.test(name)) return t("med.invalidChars");
    if (list.some((n) => n.toLowerCase() === name.toLowerCase())) return t("med.duplicate");
    if (list.length >= LIMITS.maxMedicines) return t("med.max", { n: LIMITS.maxMedicines });
    return null;
  }

  function addName(raw: string) {
    const err = validateName(raw, names);
    if (err !== null) {
      if (err) setInputError(err);
      return;
    }
    setNames((ns) => [...ns, raw.trim().replace(/\s+/g, " ")]);
    setDraft("");
    setInputError(null);
  }

  function onDraftKey(e: KeyboardEvent<HTMLInputElement>) {
    if ((e.key === "Enter" || e.key === ",") && draft.trim()) {
      e.preventDefault();
      addName(draft);
    } else if (e.key === "Backspace" && !draft && names.length) {
      setNames(names.slice(0, -1));
    }
  }

  async function onPhoto(file: File | undefined) {
    if (!file) return;
    setPhase({ name: "resolving", photo: true });
    const image = await prepareImage(file);
    if (!image) return setPhase({ name: "input", error: "photoTooBig" });
    const res = await postJson<{ medicines: ResolvedMedicine[] }>("/api/identify", { image, language: lang }, 45_000);
    if (!res.ok) return setPhase({ name: "input", error: res.code });
    if (!res.data.medicines.length) return setPhase({ name: "input", error: "photoNone" });
    const add: string[] = [];
    const nextKnown = { ...known };
    for (const m of res.data.medicines) {
      if (validateName(m.input, [...names, ...add]) === null) {
        add.push(m.input);
        nextKnown[m.input.toLowerCase()] = m;
      }
    }
    setKnown(nextKnown);
    setNames((ns) => [...ns, ...add]);
    setPhase({ name: "input" });
  }

  async function resolve() {
    const list = draft.trim() && validateName(draft, names) === null ? [...names, draft.trim()] : names;
    setDraft("");
    setNames(list);
    if (list.length < LIMITS.minMedicines) {
      setInputError(t("med.min", { n: LIMITS.minMedicines }));
      return;
    }
    const todo = list.filter((n) => !known[n.toLowerCase()]);
    const merge = (found: ResolvedMedicine[]) => list.map((n) => known[n.toLowerCase()] ?? found.find((f) => f.input.toLowerCase() === n.toLowerCase()) ?? { input: n, status: "unknown" as const, ingredients: [] });

    // Offline: guess on the device and ask the user to confirm carefully.
    if (isOffline()) {
      setResolved(merge(todo.map((n) => ({ input: n, status: "unknown" as const, ingredients: guessIngredients(n) }))));
      setPhase({ name: "confirm", offline: true });
      return;
    }
    if (!todo.length) {
      setResolved(merge([]));
      setPhase({ name: "confirm" });
      return;
    }
    setPhase({ name: "resolving" });
    const res = await postJson<{ medicines: ResolvedMedicine[] }>("/api/identify", { names: todo, language: lang }, 45_000);
    if (!res.ok) {
      if (isQueueable(res.code)) {
        setResolved(merge(todo.map((n) => ({ input: n, status: "unknown" as const, ingredients: guessIngredients(n) }))));
        setPhase({ name: "confirm", offline: true });
      } else setPhase({ name: "input", error: res.code });
      return;
    }
    setResolved(merge(res.data.medicines));
    setPhase({ name: "confirm" });
  }

  const ready = resolved.length >= LIMITS.minMedicines && resolved.every((m) => m.ingredients.length > 0);

  async function check() {
    if (!ready) return;
    const profileId = profile.id;
    const base: MedicineCheck = { id: newId(), createdAt: Date.now(), medicines: resolved, result: null, language: lang };
    const queue = () => {
      update((d) => enqueue(addCheck(d, profileId, { ...base, pending: true }), { id: newId(), profileId, kind: "check", refId: base.id, createdAt: Date.now() }));
      onComplete(base.id);
    };
    if (isOffline()) return queue();
    setPhase({ name: "checking" });
    const res = await postJson<CheckResponse>("/api/check", { language: lang, medicines: resolved.map((m) => ({ name: m.input, ingredients: m.ingredients })) }, 90_000);
    if (res.ok) {
      update((d) => addCheck(d, profileId, { ...base, result: res.data }));
      onComplete(base.id);
    } else if (isQueueable(res.code)) {
      queue();
    } else {
      setPhase({ name: "confirm", error: res.code });
    }
  }

  const usual = profile.medicines.filter((m) => !names.some((n) => n.toLowerCase() === m.toLowerCase()));
  const inputErrorText =
    phase.name === "input" && phase.error ? (phase.error === "photoNone" ? t("med.photoNone") : phase.error === "photoTooBig" ? t("med.photoTooBig") : t(`err.${phase.error}`)) : null;
  const btn = "flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-4 text-sm";

  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-soft sm:p-6" aria-labelledby="med-heading" data-testid="medicine-checker">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/15 text-accent-ink">
            <PillIcon />
          </span>
          <h2 id="med-heading" ref={headingRef} tabIndex={-1} className="font-serif text-xl font-semibold outline-none">
            {t("med.title")}
          </h2>
        </div>
        <button type="button" onClick={onCancel} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-subtle hover:text-text" aria-label={t("med.close")}>
          <CloseIcon />
        </button>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={phase.name} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
          {phase.name === "input" && (
            <div className="space-y-4">
              <p className="text-[0.95rem]">{t("med.intro", { min: LIMITS.minMedicines, max: LIMITS.maxMedicines })}</p>
              <div className="rounded-xl border border-border bg-bg p-2 focus-within:border-accent">
                <ul className="flex flex-wrap gap-1.5" aria-label={t("chat.medicines")}>
                  <AnimatePresence initial={false}>
                    {names.map((n) => (
                      <motion.li
                        key={n}
                        layout
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                        className="flex items-center gap-1 rounded-full bg-accent/15 py-0.5 pe-0.5 ps-3 text-sm"
                        data-testid="medicine-chip"
                      >
                        <span className="latin">{n}</span>
                        <button type="button" onClick={() => setNames(names.filter((x) => x !== n))} className="flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-card hover:text-text" aria-label={t("med.remove", { name: n })}>
                          <CloseIcon size={14} />
                        </button>
                      </motion.li>
                    ))}
                  </AnimatePresence>
                  <li className="min-w-[10rem] flex-1">
                    <label htmlFor="medicine-input" className="sr-only">
                      {t("med.inputLabel")}
                    </label>
                    <input
                      id="medicine-input"
                      value={draft}
                      onChange={(e) => {
                        setDraft(e.target.value);
                        setInputError(null);
                      }}
                      onKeyDown={onDraftKey}
                      maxLength={LIMITS.medicineNameChars + 5}
                      placeholder={names.length ? t("med.placeholderMore") : t("med.placeholder")}
                      className="min-h-11 w-full bg-transparent px-2 text-sm outline-none placeholder:text-muted"
                      aria-describedby="medicine-input-help"
                      aria-invalid={!!inputError || undefined}
                      disabled={names.length >= LIMITS.maxMedicines}
                      enterKeyHint="enter"
                      autoComplete="off"
                    />
                  </li>
                </ul>
              </div>
              <p id="medicine-input-help" className={`text-xs ${inputError ? "text-danger" : "text-muted"}`} aria-live="polite">
                {inputError ?? t("med.added", { n: names.length, max: LIMITS.maxMedicines })}
              </p>

              {usual.length > 0 && (
                <div>
                  <p className="mb-1.5 text-xs text-muted">{t("med.fromProfile", { name: profile.name })}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {usual.map((m) => (
                      <button key={m} type="button" onClick={() => addName(m)} className="flex min-h-11 items-center gap-1 rounded-full border border-dashed border-border px-3 text-sm hover:border-accent">
                        <PlusIcon size={14} /> <span className="latin">{m}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {inputErrorText && <ErrorNote message={inputErrorText} testId="medicine-error" />}

              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => fileRef.current?.click()} className={`${btn} border border-border hover:border-accent`} data-testid="photo-button">
                  <CameraIcon size={17} /> {t("med.photo")}
                </button>
                <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="sr-only" tabIndex={-1} aria-label={t("med.photo")} onChange={(e) => void onPhoto(e.target.files?.[0])} data-testid="photo-input" />
                {names.length === 0 && (
                  <button type="button" onClick={() => setNames(SAMPLE_MEDICINES.slice(0, 3))} className={`${btn} border border-border hover:border-accent`}>
                    <SparkIcon size={16} /> {t("med.trySample")}
                  </button>
                )}
              </div>
              <p className="text-xs text-muted">{t("med.photoHelp")}</p>

              <button
                type="button"
                onClick={() => void resolve()}
                disabled={names.length + (draft.trim() ? 1 : 0) < LIMITS.minMedicines}
                className={`${btn} w-full bg-accent font-medium text-on-accent hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto`}
                data-testid="find-ingredients"
              >
                {t("med.findIngredients")}
              </button>
              <p className="text-xs text-muted">{t("med.sentNote")}</p>
            </div>
          )}

          {phase.name === "resolving" && (
            <div className="space-y-3">
              <StatusStage stage="resolving" />
              <ResultSkeleton label={phase.photo ? t("med.photoReading") : t("med.resolving")} />
            </div>
          )}

          {phase.name === "confirm" && (
            <div className="space-y-4">
              <p className={`text-[0.95rem] ${phase.offline ? "rounded-xl border border-warn/50 bg-warn/10 p-3" : ""}`} role={phase.offline ? "status" : undefined}>
                {phase.offline ? t("med.offlineConfirm") : t("med.confirmIntro")}
              </p>
              <ul className="space-y-3">
                {resolved.map((m, idx) => (
                  <ConfirmRow
                    key={m.input}
                    medicine={m}
                    canRemove={resolved.length > LIMITS.minMedicines}
                    onChange={(next) => setResolved(resolved.map((r, i) => (i === idx ? next : r)))}
                    onRemove={() => setResolved(resolved.filter((_, i) => i !== idx))}
                  />
                ))}
              </ul>
              {phase.error && <ErrorNote message={t(`err.${phase.error}`)} onRetry={() => void check()} testId="medicine-error" />}
              {!ready && <p className="text-sm text-warn">{t("med.needIngredient")}</p>}
              <div className="flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={() => void check()}
                  disabled={!ready}
                  className={`${btn} bg-accent font-medium text-on-accent hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40`}
                  data-testid="confirm-ingredients"
                >
                  <CheckIcon size={16} /> {phase.offline ? t("med.queue") : t("med.confirm")}
                </button>
                <button type="button" onClick={() => setPhase({ name: "input" })} className={`${btn} border border-border hover:border-accent`}>
                  {t("common.back")}
                </button>
              </div>
            </div>
          )}

          {phase.name === "checking" && (
            <div className="space-y-3">
              <StatusStage stage="comparing" />
              <ResultSkeleton label={t("med.checking")} />
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </section>
  );
}

function ConfirmRow({ medicine, canRemove, onChange, onRemove }: { medicine: ResolvedMedicine; canRemove: boolean; onChange: (m: ResolvedMedicine) => void; onRemove: () => void }) {
  const { t } = useI18n();
  const [draft, setDraft] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const id = `ing-${medicine.input.replace(/[^a-z0-9]/gi, "-")}`;

  const add = () => {
    const v = draft.trim().toLowerCase().replace(/\s+/g, " ");
    if (!v) return;
    if (v.length < 2 || v.length > 80 || !INGREDIENT_RE.test(v)) return setErr(t("med.invalidChars"));
    if (medicine.ingredients.includes(v)) return setErr(t("med.alreadyListed"));
    if (medicine.ingredients.length >= LIMITS.maxIngredientsPerMedicine) return setErr(t("med.maxIngredients", { n: LIMITS.maxIngredientsPerMedicine }));
    onChange({ ...medicine, ingredients: [...medicine.ingredients, v], status: "resolved" });
    setDraft("");
    setErr(null);
  };

  return (
    <li className="rounded-xl border border-border bg-bg p-3" data-testid="confirm-row">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="latin font-medium">{medicine.input}</p>
          {medicine.status === "unknown" && medicine.ingredients.length === 0 ? (
            <p className="mt-0.5 flex items-center gap-1.5 text-sm text-warn" data-testid="unknown-medicine">
              <AlertIcon size={15} /> {t("med.unknown")}
            </p>
          ) : (
            medicine.note && <p className="mt-0.5 text-xs text-muted">{medicine.note}</p>
          )}
        </div>
        {canRemove && (
          <button type="button" onClick={onRemove} className="min-h-11 rounded-lg px-2 text-xs text-muted hover:bg-subtle hover:text-danger" aria-label={t("med.removeFromCheck", { name: medicine.input })}>
            {t("common.remove")}
          </button>
        )}
      </div>
      <ul className="mt-2 flex flex-wrap items-center gap-1.5" aria-label={t("med.ingredientsOf", { name: medicine.input })}>
        {medicine.ingredients.map((ing) => (
          <li key={ing} className="flex items-center gap-1 rounded-full border border-border bg-card py-0.5 pe-0.5 ps-2.5 text-sm">
            <span className="latin">{ing}</span>
            <button
              type="button"
              onClick={() => onChange({ ...medicine, ingredients: medicine.ingredients.filter((x) => x !== ing) })}
              className="flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-subtle hover:text-text"
              aria-label={t("med.removeIngredient", { name: ing })}
            >
              <CloseIcon size={13} />
            </button>
          </li>
        ))}
        <li className="flex items-center gap-1">
          <label htmlFor={id} className="sr-only">
            {t("med.addIngredientTo", { name: medicine.input })}
          </label>
          <input
            id={id}
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              setErr(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add();
              }
            }}
            placeholder={t("med.addIngredient")}
            className="min-h-11 w-40 rounded-full border border-dashed border-border bg-transparent px-3 text-sm outline-none placeholder:text-muted focus:border-accent"
            dir="ltr"
          />
          <button type="button" onClick={add} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted hover:bg-subtle hover:text-text" aria-label={t("med.addIngredientTo", { name: medicine.input })}>
            <PlusIcon size={15} />
          </button>
        </li>
      </ul>
      {err && (
        <p className="mt-1 text-xs text-danger" role="alert">
          {err}
        </p>
      )}
    </li>
  );
}
