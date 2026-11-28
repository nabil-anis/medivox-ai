"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { dirFor, isLang, LANG_COOKIE, translate, type Lang, type MessageKey, type Vars } from "./index";

interface I18nValue {
  lang: Lang;
  dir: "ltr" | "rtl";
  t: (key: MessageKey, vars?: Vars) => string;
  setLang: (lang: Lang) => void;
}

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ initialLang, children }: { initialLang: Lang; children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    document.documentElement.lang = next;
    document.documentElement.dir = dirFor(next);
    // A cookie lets the server render the right language and direction on the next visit (no flash).
    document.cookie = `${LANG_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
  }, []);

  // A page served from the offline cache may have been rendered in the other language: follow the cookie.
  useEffect(() => {
    const m = new RegExp(`(?:^|; )${LANG_COOKIE}=([^;]+)`).exec(document.cookie);
    const saved = m?.[1];
    if (!isLang(saved) || saved === initialLang) return;
    const id = setTimeout(() => setLang(saved), 0);
    return () => clearTimeout(id);
  }, [initialLang, setLang]);

  const value = useMemo<I18nValue>(
    () => ({ lang, dir: dirFor(lang), t: (key, vars) => translate(lang, key, vars), setLang }),
    [lang, setLang],
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside I18nProvider");
  return ctx;
}
