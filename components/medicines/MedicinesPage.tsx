"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { addCheck, deleteCheck } from "@/lib/store/ops";
import { update, useActiveProfile } from "@/lib/store/store";
import { useToast } from "../ui/Toast";
import { TrashIcon } from "../ui/icons";
import { MedicineChecker } from "./MedicineChecker";
import { MedicineResultCard } from "./MedicineResultCard";

/** One continuous page: add medicines, see the answer right below, earlier checks underneath. */
export function MedicinesPage() {
  const { t } = useI18n();
  const profile = useActiveProfile();
  const toast = useToast();
  const [latestId, setLatestId] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  const latest = latestId ? profile.checks.find((c) => c.id === latestId) : undefined;
  const earlier = profile.checks.filter((c) => c.id !== latestId);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-20 pt-12 sm:px-6 sm:pt-16">
      <MedicineChecker
        key={round}
        onComplete={(id) => {
          setLatestId(id);
          setRound((r) => r + 1);
          requestAnimationFrame(() => document.getElementById("latest-result")?.scrollIntoView({ behavior: "smooth", block: "start" }));
        }}
      />

      {latest && (
        <motion.div id="latest-result" className="mt-12 scroll-mt-24" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
          <MedicineResultCard check={latest} />
        </motion.div>
      )}

      <section aria-labelledby="med-history" className="mt-20 border-t border-border pt-8">
        <h2 id="med-history" className="eyebrow">
          {t("med.history")}
        </h2>
        {earlier.length === 0 ? (
          <p className="mt-4 text-muted">{t("med.noHistory", { name: profile.name })}</p>
        ) : (
          <ul className="mt-6 space-y-6">
            <AnimatePresence initial={false}>
              {earlier.slice(0, 20).map((c) => (
                <motion.li key={c.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="relative">
                  <MedicineResultCard check={c} />
                  <button
                    type="button"
                    className="absolute end-3 top-3 flex h-11 w-11 items-center justify-center rounded-full text-muted hover:bg-subtle hover:text-danger"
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
  );
}
