"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { addVoiceSession, deleteVoiceSession } from "@/lib/store/ops";
import { update, useActiveProfile, useData } from "@/lib/store/store";
import { SetupBanner } from "../ui/SetupBanner";
import { useToast } from "../ui/Toast";
import { MicIcon, TrashIcon } from "../ui/icons";
import { TrendPanel } from "./TrendPanel";
import { VoiceCheck } from "./VoiceCheck";
import { VoiceResultCard } from "./VoiceResultCard";

export function VoicePage() {
  const { t } = useI18n();
  const profile = useActiveProfile();
  const { settings } = useData();
  const toast = useToast();
  const [flow, setFlow] = useState(true);
  const [latestId, setLatestId] = useState<string | null>(null);
  const sessions = [...profile.voiceSessions].sort((a, b) => b.createdAt - a.createdAt);
  const latest = latestId ? sessions.find((s) => s.id === latestId) : undefined;
  const earlier = sessions.filter((s) => s.id !== latestId);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-[760px] space-y-6 px-4 py-6 sm:px-6">
        <SetupBanner />
        <h1 className="sr-only">{t("voice.title")}</h1>
        {flow ? (
          <VoiceCheck
            onCancel={() => setFlow(false)}
            onComplete={(id) => {
              setLatestId(id);
              setFlow(false);
            }}
          />
        ) : (
          <button
            type="button"
            onClick={() => setFlow(true)}
            className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-5 font-medium text-on-accent shadow-soft hover:bg-accent-hover"
          >
            <MicIcon /> {t("voice.start")}
          </button>
        )}
        {latest && <VoiceResultCard session={latest} defaultOpen />}
        <TrendPanel sessions={profile.voiceSessions} alertsOn={settings.trendAlerts} />
        <section aria-labelledby="voice-history">
          <h2 id="voice-history" className="mb-3 font-serif text-lg font-semibold">
            {t("voice.history")}
          </h2>
          {earlier.length === 0 ? (
            <p className="text-sm text-muted">{t("voice.noHistory", { name: profile.name })}</p>
          ) : (
            <ul className="space-y-4">
              <AnimatePresence initial={false}>
                {earlier.slice(0, 20).map((s, i) => (
                  <motion.li key={s.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i, 6) * 0.04 } }} exit={{ opacity: 0, scale: 0.98 }} className="relative">
                    <VoiceResultCard session={s} />
                    <button
                      type="button"
                      className="absolute end-3 top-14 flex h-11 w-11 items-center justify-center rounded-lg text-muted hover:text-danger"
                      aria-label={`${t("profile.delete")}: ${t("voice.resultTitle")}`}
                      onClick={() => {
                        const pid = profile.id;
                        update((d) => deleteVoiceSession(d, pid, s.id));
                        toast.show(t("chat.resultRemoved"), { undo: () => update((d) => addVoiceSession(d, pid, s)) });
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
