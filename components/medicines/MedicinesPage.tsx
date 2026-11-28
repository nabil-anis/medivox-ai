"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { addCheck, deleteCheck } from "@/lib/store/ops";
import { update, useActiveProfile } from "@/lib/store/store";
import { SetupBanner } from "../ui/SetupBanner";
import { useToast } from "../ui/Toast";
import { PillIcon, TrashIcon } from "../ui/icons";
import { MedicineChecker } from "./MedicineChecker";
import { MedicineResultCard } from "./MedicineResultCard";

export function MedicinesPage() {
  const { t } = useI18n();
  const profile = useActiveProfile();
  const toast = useToast();
  const [flow, setFlow] = useState(true);
  const [latestId, setLatestId] = useState<string | null>(null);
  const latest = latestId ? profile.checks.find((c) => c.id === latestId) : undefined;
  const earlier = profile.checks.filter((c) => c.id !== latestId);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-[760px] space-y-6 px-4 py-6 sm:px-6">
        <SetupBanner />
        <h1 className="sr-only">{t("med.title")}</h1>
        {flow ? (
          <MedicineChecker
            onCancel={() => setFlow(false)}
            onComplete={(id) => {
              setLatestId(id);
              setFlow(false);
            }}
          />
        ) : (
          <button type="button" onClick={() => setFlow(true)} className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-5 font-medium text-on-accent shadow-soft hover:bg-accent-hover">
            <PillIcon /> {t("home.card.medicines")}
          </button>
        )}
        {latest && <MedicineResultCard check={latest} />}
        <section aria-labelledby="med-history">
          <h2 id="med-history" className="mb-3 font-serif text-lg font-semibold">
            {t("med.history")}
          </h2>
          {earlier.length === 0 ? (
            <p className="text-sm text-muted">{t("med.noHistory", { name: profile.name })}</p>
          ) : (
            <ul className="space-y-4">
              <AnimatePresence initial={false}>
                {earlier.slice(0, 20).map((c, i) => (
                  <motion.li key={c.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i, 6) * 0.04 } }} exit={{ opacity: 0, scale: 0.98 }} className="relative">
                    <MedicineResultCard check={c} />
                    <button
                      type="button"
                      className="absolute end-3 top-3 flex h-11 w-11 items-center justify-center rounded-lg text-muted hover:text-danger"
                      aria-label={`${t("profile.delete")}: ${t("res.title")}`}
                      onClick={() => {
                        const pid = profile.id;
                        update((d) => deleteCheck(d, pid, c.id));
                        toast.show(t("chat.resultRemoved"), { undo: () => update((d) => addCheck(d, pid, c)) });
                      }}
                    >
                      <TrashIcon size={16} />
                    </button>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
