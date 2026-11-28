"use client";

import { MotionConfig } from "motion/react";
import type { Lang } from "@/lib/i18n";
import { I18nProvider } from "@/lib/i18n/I18nProvider";
import { AppShell } from "./AppShell";
import { QueueRunner } from "./OnlineProvider";
import { ServiceWorker } from "./ServiceWorker";
import { StoreGate } from "./StoreGate";
import { Tour } from "./tour/Tour";
import { ToastProvider } from "./ui/Toast";

export function Providers({ initialLang, children }: { initialLang: Lang; children: React.ReactNode }) {
  return (
    <I18nProvider initialLang={initialLang}>
      {/* Respects the operating system's "reduce motion" setting for every animation. */}
      <MotionConfig reducedMotion="user">
        <ToastProvider>
          <StoreGate>
            <AppShell>{children}</AppShell>
            <QueueRunner />
            <Tour />
          </StoreGate>
        </ToastProvider>
      </MotionConfig>
      <ServiceWorker />
    </I18nProvider>
  );
}
