"use client";

import { useI18n } from "@/lib/i18n/I18nProvider";
import { AlertIcon } from "./icons";

export function ErrorNote({ message, onRetry, testId }: { message: string; onRetry?: () => void; testId?: string }) {
  const { t } = useI18n();
  return (
    <div role="alert" data-testid={testId ?? "error-note"} className="flex items-start gap-3 rounded-2xl border border-danger/40 bg-danger/5 px-4 py-3 text-sm">
      <AlertIcon className="mt-0.5 shrink-0 text-danger" />
      <div className="flex-1">
        <p>{message}</p>
        {onRetry && (
          <button type="button" onClick={onRetry} className="mt-1 min-h-11 font-medium text-accent-ink underline underline-offset-2">
            {t("common.retry")}
          </button>
        )}
      </div>
    </div>
  );
}
