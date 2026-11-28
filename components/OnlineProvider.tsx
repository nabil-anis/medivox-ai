"use client";

import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { isQueueable, postJson } from "@/lib/client/api";
import type { CheckResponse, VoiceAiResult } from "@/lib/gemini/schemas";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { dequeue, updateCheck, updateVoiceSession } from "@/lib/store/ops";
import { getData, update } from "@/lib/store/store";
import { useToast } from "./ui/Toast";
import { WifiOffIcon } from "./ui/icons";

function subscribe(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

export function useOnline(): boolean {
  return useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
}

/**
 * Runs requests saved while offline (medicine checks and voice explanations)
 * as soon as the connection returns, then fills in the saved records.
 */
export function QueueRunner() {
  const online = useOnline();
  const running = useRef(false);
  const { t } = useI18n();
  const toast = useToast();

  const run = useCallback(async () => {
    if (running.current) return;
    const start = getData();
    if (!start || !start.queue.length || !navigator.onLine) return;
    running.current = true;
    toast.show(t("offline.back", { n: start.queue.length }));
    try {
      for (const item of [...start.queue]) {
        const data = getData();
        const profile = data?.profiles.find((p) => p.id === item.profileId);
        if (!data || !profile) {
          update((d) => dequeue(d, item.refId));
          continue;
        }
        if (item.kind === "check") {
          const check = profile.checks.find((c) => c.id === item.refId);
          if (!check) {
            update((d) => dequeue(d, item.refId));
            continue;
          }
          const res = await postJson<CheckResponse>("/api/check", {
            language: check.language,
            medicines: check.medicines.map((m) => ({ name: m.input, ingredients: m.ingredients })),
          }, 90_000);
          if (!res.ok && isQueueable(res.code)) break;
          update((d) => dequeue(updateCheck(d, profile.id, check.id, res.ok ? { result: res.data, pending: false, errorCode: undefined } : { pending: false, errorCode: res.code }), check.id));
        } else {
          const session = profile.voiceSessions.find((s) => s.id === item.refId);
          if (!session) {
            update((d) => dequeue(d, item.refId));
            continue;
          }
          const res = await postJson<{ result: VoiceAiResult }>("/api/explain-voice", {
            features: session.features,
            quality: session.quality,
            userNote: session.userNote,
            language: session.language,
          });
          if (!res.ok && isQueueable(res.code)) break;
          update((d) =>
            dequeue(
              updateVoiceSession(d, profile.id, session.id, res.ok ? { result: res.data.result, pending: false, errorCode: undefined } : { pending: false, errorCode: res.code }),
              session.id,
            ),
          );
        }
        toast.show(t("offline.done"));
      }
    } finally {
      running.current = false;
    }
  }, [t, toast]);

  useEffect(() => {
    if (online) void run();
  }, [online, run]);

  return null;
}

export function OfflineBanner() {
  const online = useOnline();
  const { t } = useI18n();
  if (online) return null;
  return (
    <div role="status" className="flex items-center gap-2 border-b border-border bg-subtle px-4 py-2 text-sm" data-testid="offline-banner">
      <WifiOffIcon size={17} className="shrink-0 text-muted" />
      <span>{t("offline.banner")}</span>
    </div>
  );
}
