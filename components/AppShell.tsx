"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import type { MessageKey } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { deleteConversation, upsertConversation } from "@/lib/store/ops";
import { update, useActiveProfile } from "@/lib/store/store";
import { OfflineBanner } from "./OnlineProvider";
import { ProfileSwitcher } from "./profiles/ProfileSwitcher";
import { LangToggle } from "./ui/LangToggle";
import { Logo } from "./ui/Logo";
import { ThemeToggle } from "./ui/ThemeToggle";
import { useToast } from "./ui/Toast";
import {
  ChatIcon,
  CloseIcon,
  CubeIcon,
  DotsIcon,
  HomeIcon,
  MenuIcon,
  MicIcon,
  PillIcon,
  PlusIcon,
  SettingsIcon,
  ShieldIcon,
  SparkIcon,
  TrashIcon,
  UsersIcon,
} from "./ui/icons";

type Icon = (p: { size?: number; className?: string }) => React.ReactElement;

const NAV: { href: string; key: MessageKey; icon: Icon; tour?: string }[] = [
  { href: "/assistant", key: "nav.assistant", icon: SparkIcon, tour: "assistant" },
  { href: "/medicines", key: "nav.medicines", icon: PillIcon, tour: "medicines" },
  { href: "/voice", key: "nav.voice", icon: MicIcon, tour: "voice" },
  { href: "/how-it-works", key: "nav.how", icon: CubeIcon },
  { href: "/profiles", key: "nav.profiles", icon: UsersIcon },
  { href: "/settings", key: "nav.settings", icon: SettingsIcon, tour: "settings" },
  { href: "/privacy", key: "nav.privacy", icon: ShieldIcon },
];

function HistoryList({ onNavigate }: { onNavigate: () => void }) {
  const profile = useActiveProfile();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { t } = useI18n();
  const toast = useToast();
  const active = pathname === "/" ? params.get("c") : null;
  const history = profile.conversations;

  if (!history.length) return <p className="px-3 py-2 text-sm text-muted">{t("nav.historyEmpty")}</p>;
  return (
    <ul className="space-y-0.5" aria-label={t("nav.history")}>
      {history.map((c) => (
        <li key={c.id} className="group relative">
          <Link
            href={`/?c=${encodeURIComponent(c.id)}`}
            onClick={onNavigate}
            aria-current={active === c.id ? "page" : undefined}
            className={`flex min-h-11 items-center truncate rounded-xl pe-11 ps-3 text-sm hover:bg-card ${active === c.id ? "bg-card font-medium" : "text-text/85"}`}
          >
            <span className="truncate">{c.title}</span>
          </Link>
          <button
            type="button"
            onClick={() => {
              const profileId = profile.id;
              update((d) => deleteConversation(d, profileId, c.id));
              if (active === c.id) router.push("/");
              toast.show(t("nav.deleteChat", { title: c.title }), { undo: () => update((d) => upsertConversation(d, profileId, c)) });
            }}
            className="absolute end-0 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-muted hover:text-danger md:opacity-0 md:group-hover:opacity-100 md:focus:opacity-100"
            aria-label={t("nav.deleteChat", { title: c.title })}
          >
            <TrashIcon size={15} />
          </button>
        </li>
      ))}
    </ul>
  );
}

function NavLink({ href, label, icon: Icon, current, onNavigate, tour, layoutGroup }: { href: string; label: string; icon: Icon; current: boolean; onNavigate: () => void; tour?: string; layoutGroup: string }) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={current ? "page" : undefined}
      data-tour={tour}
      className={`relative flex min-h-11 items-center gap-3 rounded-2xl px-3 text-sm transition-colors ${current ? "font-medium text-text" : "text-text/80 hover:bg-subtle hover:text-text"}`}
    >
      {current && (
        <motion.span layoutId={`nav-active-${layoutGroup}`} className="glass-strong absolute inset-0 rounded-2xl" transition={{ type: "spring", stiffness: 520, damping: 38 }} />
      )}
      <Icon className={`relative ${current ? "text-accent-ink" : "text-muted"}`} />
      <span className="relative">{label}</span>
    </Link>
  );
}

function Sidebar({ onNavigate, group }: { onNavigate: () => void; group: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const { t } = useI18n();
  return (
    <div className="flex h-full flex-col">
      <div className="px-4 pb-3 pt-5">
        <Link href="/" onClick={onNavigate} aria-label={t("nav.home")} className="inline-block rounded-xl">
          <Logo name={t("app.name")} />
        </Link>
      </div>
      <div className="px-2.5 pb-2">
        <ProfileSwitcher />
      </div>
      <nav aria-label={t("nav.main")} className="px-2.5">
        <button
          type="button"
          onClick={() => {
            onNavigate();
            router.push(`/?new=${Date.now().toString(36)}`);
          }}
          className="btn-primary mb-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl px-3 text-sm font-semibold"
        >
          <PlusIcon /> {t("nav.newChat")}
        </button>
        <ul className="space-y-0.5">
          {NAV.map((n) => (
            <li key={n.href}>
              <NavLink href={n.href} label={t(n.key)} icon={n.icon} current={pathname === n.href} onNavigate={onNavigate} tour={n.tour} layoutGroup={group} />
            </li>
          ))}
        </ul>
      </nav>
      <div className="mt-4 flex min-h-0 flex-1 flex-col px-2.5">
        <h2 className="flex items-center gap-2 px-3 pb-1 text-xs font-medium uppercase tracking-wide text-muted">
          <ChatIcon size={14} /> {t("nav.history")}
        </h2>
        <div className="min-h-0 flex-1 overflow-y-auto pb-2">
          <Suspense fallback={null}>
            <HistoryList onNavigate={onNavigate} />
          </Suspense>
        </div>
      </div>
      <div className="flex items-center gap-2 px-2.5 py-3">
        <LangToggle />
        <ThemeToggle />
      </div>
    </div>
  );
}

const TABS: { href: string; key: MessageKey; icon: Icon }[] = [
  { href: "/", key: "nav.home", icon: HomeIcon },
  { href: "/assistant", key: "nav.assistantShort", icon: SparkIcon },
  { href: "/medicines", key: "chat.medicines", icon: PillIcon },
  { href: "/voice", key: "chat.voice", icon: MicIcon },
];

/** Mobile bottom tab bar: primary actions in the thumb zone. */
function BottomNav({ onMore }: { onMore: () => void }) {
  const pathname = usePathname();
  const { t } = useI18n();
  return (
    <nav aria-label={t("nav.main")} className="no-print glass-strong mx-3 mb-[max(env(safe-area-inset-bottom),0.6rem)] grid grid-cols-5 rounded-[26px] p-1 md:hidden">
      {TABS.map(({ href, key, icon: Icon }) => {
        const current = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={current ? "page" : undefined}
            className={`relative flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-[22px] text-[0.7rem] ${current ? "font-semibold text-accent-ink" : "text-muted"}`}
          >
            {current && <motion.span layoutId="tab-active" className="absolute inset-0 rounded-[22px] bg-accent/12" transition={{ type: "spring", stiffness: 520, damping: 38 }} />}
            <Icon size={20} className="relative" />
            <span className="relative max-w-full truncate px-1">{t(key)}</span>
          </Link>
        );
      })}
      <button type="button" onClick={onMore} className="flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-[22px] text-[0.7rem] text-muted" aria-label={t("nav.menu")}>
        <DotsIcon size={20} />
        <span>{t("nav.more")}</span>
      </button>
    </nav>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const { t, dir } = useI18n();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="flex h-full">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:start-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-card focus:px-3 focus:py-2">
        {t("app.skip")}
      </a>
      {/* Floating glass sidebar. */}
      <aside className="no-print hidden w-[284px] shrink-0 p-3 pe-0 md:block" aria-label={t("nav.main")}>
        <div className="glass-strong h-full overflow-hidden rounded-[28px]">
          <Sidebar onNavigate={close} group="desktop" />
        </div>
      </aside>

      {open && (
        <div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-modal="true" aria-label={t("nav.menu")}>
          <motion.button type="button" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 bg-black/25" aria-label={t("nav.closeMenu")} onClick={close} />
          <motion.aside
            initial={{ x: dir === "rtl" ? "100%" : "-100%" }}
            animate={{ x: 0 }}
            transition={{ type: "spring", stiffness: 420, damping: 40 }}
            className="glass-strong absolute inset-y-2 start-2 w-[84%] max-w-[300px] overflow-hidden rounded-[28px]"
          >
            <button type="button" onClick={close} className="absolute end-2 top-3 flex h-11 w-11 items-center justify-center rounded-lg text-muted hover:bg-card" aria-label={t("nav.closeMenu")}>
              <CloseIcon />
            </button>
            <Sidebar onNavigate={close} group="drawer" />
          </motion.aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print glass mx-2 mt-2 flex items-center gap-1 rounded-[22px] px-1.5 py-1 md:hidden">
          <button type="button" onClick={() => setOpen(true)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg hover:bg-card" aria-label={t("nav.menu")} aria-expanded={open}>
            <MenuIcon />
          </button>
          <Link href="/" aria-label={t("nav.home")} className="flex min-h-11 min-w-0 flex-1 items-center">
            <Logo name={t("app.name")} />
          </Link>
          <LangToggle className="border-0 bg-transparent px-2" />
          <ProfileSwitcher compact />
        </header>
        <OfflineBanner />
        <main id="main" className="flex min-h-0 flex-1 flex-col">
          {children}
        </main>
        <footer className="no-print px-4 py-1.5 text-center text-[0.7rem] tracking-wide text-muted" data-testid="footer">
          {t("app.footer")}
        </footer>
        <BottomNav onMore={() => setOpen(true)} />
      </div>
    </div>
  );
}
