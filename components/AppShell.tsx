"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { MessageKey } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { EasterEggs } from "./fx/EasterEggs";
import { CursorGlow, SmoothScroll } from "./fx/Motion";
import { PortalProvider } from "./fx/PortalTransition";
import { AboutSheet, CommandPalette, Dock, TabBar } from "./nav/Navigation";
import { OfflineBanner } from "./OnlineProvider";
import { ProfileSwitcher } from "./profiles/ProfileSwitcher";
import { replayTour } from "./tour/Tour";
import { LangToggle } from "./ui/LangToggle";
import { Logo } from "./ui/Logo";
import { ThemeToggle } from "./ui/ThemeToggle";
import { SearchIcon } from "./ui/icons";

const SECONDARY: { href: string; key: MessageKey; tour?: string }[] = [
  { href: "/profiles", key: "nav.profiles" },
  { href: "/settings", key: "nav.settings", tour: "settings" },
  { href: "/privacy", key: "nav.privacy" },
  { href: "/report", key: "nav.report" },
];

/** Slim top bar: the logo opens the project sheet; navigation lives in the dock / tab bar. */
function Header({
  onAbout,
  onSearch,
}: {
  onAbout: () => void;
  onSearch: () => void;
}) {
  const { t } = useI18n();
  return (
    <header className="no-print fixed inset-x-0 top-0 z-40 px-3 pt-3 sm:px-5 sm:pt-4">
      <div className="glass-strong mx-auto flex h-14 max-w-7xl items-center gap-2 rounded-full pe-1.5 ps-2">
        <button
          type="button"
          onClick={onAbout}
          aria-label={t("cmd.about")}
          className="flex min-h-11 shrink-0 items-center rounded-full px-2 hover:bg-subtle"
          data-testid="about-button"
        >
          <Logo />
        </button>
        <button
          type="button"
          onClick={onSearch}
          className="mx-auto hidden min-h-10 w-full max-w-sm items-center gap-2 rounded-full border border-border bg-subtle px-4 text-sm text-muted hover:text-text md:flex"
          aria-label={t("nav.search")}
        >
          <SearchIcon size={16} />
          <span className="flex-1 text-start">{t("nav.search")}</span>
          <kbd className="mono rounded-md border border-border px-1.5 py-0.5 text-[0.65rem]">
            ⌘K
          </kbd>
        </button>
        <div className="ms-auto flex items-center gap-1 md:ms-0">
          <LangToggle className="border-0 bg-transparent px-3 hover:bg-subtle" />
          <span className="hidden md:block">
            <ThemeToggle compact />
          </span>
          <ProfileSwitcher compact />
        </div>
      </div>
    </header>
  );
}

function Footer() {
  const { t } = useI18n();
  return (
    <footer className="no-print mt-auto">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-muted sm:px-6 md:flex-row md:items-center md:justify-between">
        <p>
          <span data-testid="footer">{t("app.footer")}</span>
          <span className="latin ms-2 text-xs opacity-60" data-testid="build">
            v{process.env.NEXT_PUBLIC_BUILD}
          </span>
        </p>
        <ul className="flex flex-wrap gap-x-5 gap-y-1">
          {SECONDARY.map((n) => (
            <li key={n.href}>
              <Link
                href={n.href}
                data-tour={n.tour}
                className="inline-flex min-h-11 items-center hover:text-text"
              >
                {t(n.key)}
              </Link>
            </li>
          ))}
          <li>
            <button
              type="button"
              onClick={replayTour}
              className="inline-flex min-h-11 items-center hover:text-text"
            >
              {t("nav.tour")}
            </button>
          </li>
        </ul>
      </div>
    </footer>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  const [palette, setPalette] = useState(false);
  const [about, setAbout] = useState(false);
  // ⌘K / Ctrl+K opens the command palette anywhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <PortalProvider>
      <SmoothScroll />
      <CursorGlow />
      <EasterEggs />
      <div className="relative z-[1] flex min-h-dvh flex-col overflow-x-clip">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:start-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-card focus:px-3 focus:py-2"
        >
          {t("app.skip")}
        </a>
        <Header
          onAbout={() => setAbout(true)}
          onSearch={() => setPalette(true)}
        />
        <OfflineBanner />
        <main id="main" className="flex flex-1 flex-col pt-20 sm:pt-24">
          {children}
        </main>
        <Footer />
        <div className="h-28 md:h-32" aria-hidden="true" />
        <Dock onSearch={() => setPalette(true)} />
        <TabBar onMore={() => setPalette(true)} />
        <CommandPalette
          open={palette}
          onClose={() => setPalette(false)}
          onAbout={() => setAbout(true)}
        />
        <AboutSheet open={about} onClose={() => setAbout(false)} />
      </div>
    </PortalProvider>
  );
}
