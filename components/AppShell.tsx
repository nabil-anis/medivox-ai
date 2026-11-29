"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { MessageKey } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { EasterEggs, fireEgg } from "./fx/EasterEggs";
import { CursorGlow, SmoothScroll } from "./fx/Motion";
import { PortalProvider } from "./fx/PortalTransition";
import { OfflineBanner } from "./OnlineProvider";
import { ProfileSwitcher } from "./profiles/ProfileSwitcher";
import { replayTour } from "./tour/Tour";
import { LangToggle } from "./ui/LangToggle";
import { Logo } from "./ui/Logo";
import { ThemeToggle } from "./ui/ThemeToggle";
import { CloseIcon, MenuIcon } from "./ui/icons";

/** The four things MediVox does. Everything else lives in the footer. */
const PRIMARY: { href: string; key: MessageKey; tour?: string }[] = [
  { href: "/assistant", key: "nav.noor", tour: "assistant" },
  { href: "/medicines", key: "nav.medicinesShort", tour: "medicines" },
  { href: "/lab", key: "nav.lab" },
  { href: "/evidence", key: "nav.evidence" },
  { href: "/voice", key: "nav.voiceShort", tour: "voice" },
  { href: "/how-it-works", key: "nav.howShort" },
];
const SECONDARY: { href: string; key: MessageKey; tour?: string }[] = [
  { href: "/profiles", key: "nav.profiles" },
  { href: "/settings", key: "nav.settings", tour: "settings" },
  { href: "/privacy", key: "nav.privacy" },
  { href: "/report", key: "nav.report" },
];

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function MobileMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const pathname = usePathname();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={t("nav.main")}
          className="glass-strong fixed inset-2 z-50 flex flex-col rounded-[28px] md:hidden"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <div className="flex h-16 items-center justify-between px-5">
            <Link
              href="/"
              onClick={onClose}
              aria-label={t("nav.home")}
              className="flex min-h-11 items-center"
            >
              <Logo />
            </Link>
            <button
              type="button"
              onClick={onClose}
              className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-subtle"
              aria-label={t("nav.closeMenu")}
            >
              <CloseIcon />
            </button>
          </div>
          <nav
            aria-label={t("nav.main")}
            className="flex-1 overflow-y-auto px-5 pb-8"
          >
            <ul>
              {PRIMARY.map((n, i) => (
                <motion.li
                  key={n.href}
                  initial={{ opacity: 0, y: 24, rotateX: -60 }}
                  animate={{ opacity: 1, y: 0, rotateX: 0 }}
                  style={{ transformPerspective: 700, transformOrigin: "50% 0%" }}
                  transition={{
                    delay: 0.04 * i,
                    type: "spring",
                    stiffness: 400,
                    damping: 34,
                  }}
                >
                  <Link
                    href={n.href}
                    onClick={onClose}
                    aria-current={
                      isActive(pathname, n.href) ? "page" : undefined
                    }
                    className={`flex min-h-16 items-center border-b border-border text-[1.75rem] font-semibold tracking-tight ${isActive(pathname, n.href) ? "text-accent-ink" : ""}`}
                  >
                    {t(n.key)}
                  </Link>
                </motion.li>
              ))}
            </ul>
            <ul className="mt-6 grid grid-cols-2 gap-x-4">
              {SECONDARY.map((n) => (
                <li key={n.href}>
                  <Link
                    href={n.href}
                    onClick={onClose}
                    className="flex min-h-12 items-center text-base text-muted hover:text-text"
                  >
                    {t(n.key)}
                  </Link>
                </li>
              ))}
            </ul>
            <div className="mt-6 flex items-center gap-2">
              <ThemeToggle />
            </div>
          </nav>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Header() {
  const { t } = useI18n();
  const pathname = usePathname();
  const [menu, setMenu] = useState(false);
  const taps = useRef<number[]>([]);
  return (
    <header className="no-print fixed inset-x-0 top-0 z-40 px-3 pt-3 sm:px-5 sm:pt-4">
      <div className="glass-strong mx-auto flex h-14 max-w-6xl items-center gap-2 rounded-full ps-4 pe-1.5 sm:ps-5">
        <Link
          href="/"
          aria-label={t("nav.home")}
          className="flex min-h-11 shrink-0 items-center"
          onClick={() => {
            // Easter egg: five quick taps on the logo.
            const now = Date.now();
            taps.current = [...taps.current.filter((x) => now - x < 2000), now];
            if (taps.current.length >= 5) {
              taps.current = [];
              fireEgg("logo");
            }
          }}
        >
          <Logo />
        </Link>
        <nav aria-label={t("nav.main")} className="mx-auto hidden md:block">
          <ul className="flex items-center gap-1">
            {PRIMARY.map((n) => {
              const active = isActive(pathname, n.href);
              return (
                <li key={n.href}>
                  <Link
                    href={n.href}
                    data-tour={n.tour}
                    aria-current={active ? "page" : undefined}
                    className={`relative flex min-h-11 items-center rounded-full px-4 text-[0.95rem] transition-colors ${active ? "font-semibold text-accent-ink" : "text-muted hover:text-text"}`}
                  >
                    {active && (
                      <motion.span
                        layoutId="nav-pill"
                        className="absolute inset-y-1 inset-x-0 rounded-full bg-accent/12 ring-1 ring-accent/20"
                        transition={{
                          type: "spring",
                          stiffness: 500,
                          damping: 40,
                        }}
                      />
                    )}
                    <span className="relative">{t(n.key)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="ms-auto flex items-center gap-1 md:ms-0">
          <LangToggle className="border-0 bg-transparent px-3 hover:bg-subtle" />
          <span className="hidden md:block">
            <ThemeToggle compact />
          </span>
          <ProfileSwitcher compact />
          <button
            type="button"
            onClick={() => setMenu(true)}
            className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-subtle md:hidden"
            aria-label={t("nav.menu")}
            aria-expanded={menu}
          >
            <MenuIcon />
          </button>
        </div>
      </div>
      <MobileMenu open={menu} onClose={() => setMenu(false)} />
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
        <Header />
        <OfflineBanner />
        <main id="main" className="flex flex-1 flex-col pt-20 sm:pt-24">
          {children}
        </main>
        <Footer />
      </div>
    </PortalProvider>
  );
}
