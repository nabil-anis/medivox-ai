"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { setActiveProfile } from "@/lib/store/ops";
import { update, useActiveProfile, useData } from "@/lib/store/store";
import { CheckIcon, ChevronDownIcon, UsersIcon } from "../ui/icons";

export function Avatar({ name, demo, size = 32 }: { name: string; demo?: boolean; size?: number }) {
  const initial = [...name.replace(/^(Sample|نمونہ):\s*/, "")][0] ?? "?";
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full font-semibold ${demo ? "border border-dashed border-accent bg-accent/10 text-accent-ink" : "bg-accent/20 text-accent-ink"}`}
      style={{ width: size, height: size, fontSize: size * 0.45 }}
      aria-hidden="true"
    >
      {initial.toUpperCase()}
    </span>
  );
}

/** Quick profile switcher (spec: family profiles). */
export function ProfileSwitcher({ compact = false }: { compact?: boolean }) {
  const { t } = useI18n();
  const data = useData();
  const active = useActiveProfile();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="relative" ref={ref} data-tour="profile">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t("profile.switcher", { name: active.name })}
        className={`flex min-h-11 w-full items-center gap-2.5 rounded-xl text-start hover:bg-card ${compact ? "px-1" : "px-2.5 py-1.5"}`}
        data-testid="profile-switcher"
      >
        <Avatar name={active.name} demo={active.demo} />
        {!compact && (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{active.name}</span>
              <span className="block text-xs text-muted">{t(`profile.age.${active.ageGroup}`)}</span>
            </span>
            <ChevronDownIcon size={16} className="text-muted" />
          </>
        )}
      </button>
      {open && (
        <div role="menu" className={`absolute top-full z-40 ${compact ? "end-0" : "inset-x-0"} mt-1 min-w-[230px] rounded-2xl border border-border bg-card p-1.5 shadow-soft`}>
          {data.profiles.map((p) => (
            <button
              key={p.id}
              type="button"
              role="menuitemradio"
              aria-checked={p.id === active.id}
              onClick={() => {
                update((d) => setActiveProfile(d, p.id));
                setOpen(false);
              }}
              className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-2.5 text-start text-sm hover:bg-subtle"
            >
              <Avatar name={p.name} demo={p.demo} size={28} />
              <span className="flex-1 truncate">{p.name}</span>
              {p.id === active.id && <CheckIcon size={16} className="text-accent-ink" />}
            </button>
          ))}
          <div className="my-1 border-t border-border" />
          <Link
            href="/profiles"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="flex min-h-11 items-center gap-2.5 rounded-xl px-2.5 text-sm text-muted hover:bg-subtle hover:text-text"
          >
            <UsersIcon size={17} /> {t("profile.manage")}
          </Link>
        </div>
      )}
    </div>
  );
}
