"use client";

import { AnimatePresence, motion } from "motion/react";
import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { CloseIcon } from "./icons";

interface ToastItem {
  id: number;
  message: string;
  undo?: () => void;
}

interface ToastApi {
  show: (message: string, opts?: { undo?: () => void; ms?: number }) => void;
}

const ToastContext = createContext<ToastApi>({ show: () => {} });

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const { t } = useI18n();

  const dismiss = useCallback((id: number) => setItems((xs) => xs.filter((x) => x.id !== id)), []);

  const show = useCallback<ToastApi["show"]>(
    (message, opts) => {
      const id = nextId.current++;
      setItems((xs) => [...xs.slice(-2), { id, message, undo: opts?.undo }]);
      setTimeout(() => dismiss(id), opts?.ms ?? (opts?.undo ? 7000 : 4500));
    },
    [dismiss],
  );

  const api = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex flex-col items-center gap-2 px-4 md:bottom-6" role="status" aria-live="polite">
        <AnimatePresence initial={false}>
          {items.map((item) => (
            <motion.div
              key={item.id}
              layout
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ type: "spring", stiffness: 420, damping: 32 }}
              className="pointer-events-auto flex min-h-11 max-w-md items-center gap-3 rounded-2xl bg-text px-4 py-2 text-sm text-bg shadow-lg"
              data-testid="toast"
            >
              <span className="flex-1">{item.message}</span>
              {item.undo && (
                <button
                  type="button"
                  className="min-h-11 rounded-lg px-2 font-semibold text-accent-hover underline-offset-2 hover:underline"
                  onClick={() => {
                    item.undo?.();
                    dismiss(item.id);
                  }}
                >
                  {t("common.undo")}
                </button>
              )}
              <button type="button" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg opacity-70 hover:opacity-100" onClick={() => dismiss(item.id)} aria-label={t("common.close")}>
                <CloseIcon size={16} />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  return useContext(ToastContext);
}
