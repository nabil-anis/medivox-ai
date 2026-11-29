"use client";

import {
  AnimatePresence,
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  type MotionValue,
} from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { MessageKey } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { REFERENCE, runBenchmark } from "@/lib/pharm/benchmark";
import { RULE_COUNT } from "@/lib/pharm/engine";
import { SUBSTANCES } from "@/lib/pharm/kb";
import { fireEgg } from "../fx/EasterEggs";
import { setTheme, useTheme } from "../ui/ThemeToggle";
import {
  CloseIcon,
  CubeIcon,
  DotsIcon,
  FlaskIcon,
  HomeIcon,
  LayersIcon,
  MicIcon,
  PillIcon,
  SearchIcon,
  SettingsIcon,
  ShieldIcon,
  SparkIcon,
  UsersIcon,
  ChartIcon,
  FileIcon,
} from "../ui/icons";
import { LogoMark } from "../ui/Logo";

type Icon = (p: { size?: number; className?: string }) => React.ReactElement;
export type Dest = {
  href: string;
  key: MessageKey;
  icon: Icon;
  color: string;
  tour?: string;
};

/** Every destination, with its colour. The dock shows these; the palette searches them. */
export const DESTS: Dest[] = [
  { href: "/", key: "nav.home", icon: HomeIcon, color: "#e5e7eb" },
  {
    href: "/assistant",
    key: "nav.noor",
    icon: SparkIcon,
    color: "#a78bfa",
    tour: "assistant",
  },
  {
    href: "/medicines",
    key: "nav.medicinesShort",
    icon: PillIcon,
    color: "#fb7185",
    tour: "medicines",
  },
  { href: "/lab", key: "nav.lab", icon: FlaskIcon, color: "#60a5fa" },
  {
    href: "/voice",
    key: "nav.voiceShort",
    icon: MicIcon,
    color: "#fb923c",
    tour: "voice",
  },
  { href: "/evidence", key: "nav.evidence", icon: ChartIcon, color: "#34d399" },
  {
    href: "/how-it-works",
    key: "nav.howShort",
    icon: LayersIcon,
    color: "#f472b6",
  },
];
export const MORE: Dest[] = [
  { href: "/profiles", key: "nav.profiles", icon: UsersIcon, color: "#c4b5fd" },
  {
    href: "/settings",
    key: "nav.settings",
    icon: SettingsIcon,
    color: "#94a3b8",
    tour: "settings",
  },
  { href: "/privacy", key: "nav.privacy", icon: ShieldIcon, color: "#6ee7b7" },
  { href: "/report", key: "nav.report", icon: FileIcon, color: "#fcd34d" },
];

/**
 * Bottom navigation shows only when it is needed: near the top or the end of a
 * page, when scrolling up, when the pointer reaches the bottom edge, or while
 * it has keyboard focus. Scrolling down to read hides it.
 */
export function useAutoHide() {
  const [visible, setVisible] = useState(true);
  const focused = useRef(false);
  useEffect(() => {
    let lastY = window.scrollY;
    let raf = 0;
    const update = () => {
      raf = 0;
      const y = window.scrollY;
      const atTop = y < 80;
      const atEnd = window.innerHeight + y >= document.documentElement.scrollHeight - 40;
      const dy = y - lastY;
      if (focused.current || atTop || atEnd) setVisible(true);
      else if (dy > 6) setVisible(false);
      else if (dy < -6) setVisible(true);
      if (Math.abs(dy) > 6) lastY = y;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.clientY > window.innerHeight - 90) setVisible(true);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onMove);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);
  const focusProps = {
    onFocusCapture: () => {
      focused.current = true;
      setVisible(true);
    },
    onBlurCapture: () => {
      focused.current = false;
    },
  };
  return { visible, focusProps };
}

export function isActive(pathname: string, href: string) {
  return href === "/"
    ? pathname === "/"
    : pathname === href || pathname.startsWith(`${href}/`);
}

/* ---------------- Desktop: magnifying dock ---------------- */

function DockItem({
  d,
  mouseX,
  active,
}: {
  d: Dest;
  mouseX: MotionValue<number>;
  active: boolean;
}) {
  const { t } = useI18n();
  const ref = useRef<HTMLAnchorElement>(null);
  const distance = useTransform(mouseX, (x) => {
    const r = ref.current?.getBoundingClientRect();
    return r ? x - (r.left + r.width / 2) : 999;
  });
  const size = useSpring(useTransform(distance, [-120, 0, 120], [44, 60, 44]), {
    stiffness: 380,
    damping: 26,
    mass: 0.4,
  });
  const lift = useTransform(size, [44, 60], [0, -8]);
  return (
    <motion.div
      style={{ width: size, height: size, y: lift }}
      className="group relative flex items-end justify-center"
    >
      <Link
        ref={ref}
        href={d.href}
        data-tour={d.tour}
        aria-current={active ? "page" : undefined}
        aria-label={t(d.key)}
        className="flex h-full w-full items-center justify-center rounded-[30%] border border-white/10 shadow-[0_10px_24px_-12px_rgb(0_0_0/0.7)] transition-colors"
        style={{
          background: active
            ? `linear-gradient(160deg, ${d.color}, color-mix(in srgb, ${d.color} 45%, #0b0b10))`
            : "linear-gradient(160deg, rgb(255 255 255 / 0.12), rgb(255 255 255 / 0.03))",
          color: active ? "#0b0b10" : d.color,
        }}
      >
        <d.icon size={19} />
      </Link>
      <span className="pointer-events-none absolute -top-9 whitespace-nowrap rounded-lg bg-black/80 px-2.5 py-1 text-xs font-medium text-white opacity-0 transition-opacity group-hover:opacity-100">
        {t(d.key)}
      </span>
      {active && (
        <motion.span
          layoutId="dock-dot"
          className="absolute -bottom-2 h-1 w-1 rounded-full bg-white"
        />
      )}
    </motion.div>
  );
}

export function Dock({ onSearch }: { onSearch: () => void }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const mouseX = useMotionValue(Infinity);
  const { visible, focusProps } = useAutoHide();
  return (
    <motion.nav
      aria-label={t("nav.main")}
      className="no-print fixed bottom-4 left-1/2 z-40 hidden -translate-x-1/2 md:block"
      initial={{ y: 120, opacity: 0 }}
      animate={visible ? { y: 0, opacity: 1 } : { y: 110, opacity: 0 }}
      transition={{ type: "spring", stiffness: 320, damping: 30 }}
      {...focusProps}
    >
      <div
        className="flex items-end gap-2 rounded-[22px] border border-white/10 bg-[rgb(14_14_22/0.72)] px-2 pb-2 pt-2 shadow-[0_24px_50px_-20px_rgb(0_0_0/0.8)] backdrop-blur-2xl"
        onMouseMove={(e) => mouseX.set(e.clientX)}
        onMouseLeave={() => mouseX.set(Infinity)}
      >
        {DESTS.map((d) => (
          <DockItem
            key={d.href}
            d={d}
            mouseX={mouseX}
            active={isActive(pathname, d.href)}
          />
        ))}
        <span
          className="mx-0.5 h-8 w-px self-center bg-white/15"
          aria-hidden="true"
        />
        <button
          type="button"
          onClick={onSearch}
          aria-label={t("nav.search")}
          className="flex h-11 items-center gap-2 self-end rounded-2xl border border-white/10 bg-white/[0.06] px-3 text-sm text-white/70 hover:text-white"
        >
          <SearchIcon size={16} />
          <kbd className="mono rounded-md border border-white/15 px-1.5 py-0.5 text-[0.65rem]">
            ⌘K
          </kbd>
        </button>
      </div>
    </motion.nav>
  );
}

/* ---------------- Mobile: iOS-style tab bar ---------------- */

const TABS = ["/", "/assistant", "/medicines", "/lab"];

export function TabBar({ onMore }: { onMore: () => void }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const tabs = DESTS.filter((d) => TABS.includes(d.href));
  const { visible, focusProps } = useAutoHide();
  return (
    <motion.nav
      aria-label={t("nav.main")}
      className="no-print fixed inset-x-5 bottom-[max(env(safe-area-inset-bottom),0.6rem)] z-40 md:hidden"
      initial={false}
      animate={visible ? { y: 0, opacity: 1 } : { y: 110, opacity: 0 }}
      transition={{ type: "spring", stiffness: 320, damping: 30 }}
      {...focusProps}
    >
      <div className="grid grid-cols-5 rounded-[24px] border border-white/10 bg-[rgb(14_14_22/0.78)] p-1 shadow-[0_16px_40px_-16px_rgb(0_0_0/0.8)] backdrop-blur-2xl">
        {tabs.map((d) => {
          const active = isActive(pathname, d.href);
          return (
            <Link
              key={d.href}
              href={d.href}
              data-tour={d.tour}
              aria-current={active ? "page" : undefined}
              className="relative flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-[20px] text-[0.62rem] font-medium"
              style={{ color: active ? d.color : "rgb(255 255 255 / 0.6)" }}
            >
              {active && (
                <motion.span
                  layoutId="tab-pill"
                  className="absolute inset-0 rounded-[22px] bg-white/10"
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                />
              )}
              <motion.span
                className="relative"
                animate={{ scale: active ? 1.12 : 1, y: active ? -1 : 0 }}
                transition={{ type: "spring", stiffness: 500, damping: 26 }}
              >
                <d.icon size={19} />
              </motion.span>
              <span className="relative max-w-full truncate px-1">
                {t(d.key)}
              </span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={onMore}
          aria-label={t("nav.menu")}
          className="flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-[20px] text-[0.62rem] font-medium text-white/60"
        >
          <DotsIcon size={19} />
          <span>{t("nav.more")}</span>
        </button>
      </div>
    </motion.nav>
  );
}

/* ---------------- Command palette (⌘K) — also the mobile "More" sheet ---------------- */

type Item = {
  id: string;
  label: string;
  icon: Icon;
  color: string;
  run: () => void;
  group: "pages" | "actions";
};

export function CommandPalette({
  open,
  onClose,
  onAbout,
}: {
  open: boolean;
  onClose: () => void;
  onAbout: () => void;
}) {
  const { t, lang, setLang } = useI18n();
  const router = useRouter();
  const theme = useTheme();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);

  const items: Item[] = useMemo(
    () => [
      ...[...DESTS, ...MORE].map((d) => ({
        id: d.href,
        label: t(d.key),
        icon: d.icon,
        color: d.color,
        group: "pages" as const,
        run: () => router.push(d.href),
      })),
      {
        id: "about",
        label: t("cmd.about"),
        icon: SparkIcon,
        color: "#a78bfa",
        group: "actions",
        run: onAbout,
      },
      {
        id: "theme",
        label: t("cmd.theme"),
        icon: CubeIcon,
        color: "#93c5fd",
        group: "actions",
        run: () => setTheme(theme === "dark" ? "light" : "dark"),
      },
      {
        id: "lang",
        label: t("cmd.lang"),
        icon: CubeIcon,
        color: "#fcd34d",
        group: "actions",
        run: () => setLang(lang === "en" ? "ur" : "en"),
      },
      {
        id: "rain",
        label: t("cmd.rain"),
        icon: PillIcon,
        color: "#f472b6",
        group: "actions",
        run: () => fireEgg("rain"),
      },
    ],
    [t, router, onAbout, theme, lang, setLang],
  );
  const filtered = items.filter((i) =>
    i.label.toLowerCase().includes(q.trim().toLowerCase()),
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSel((s) => Math.min(s + 1, filtered.length - 1));
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setSel((s) => Math.max(s - 1, 0));
      }
      if (e.key === "Enter" && filtered[sel]) {
        e.preventDefault();
        filtered[sel]!.run();
        onClose();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose, filtered, sel]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[80] flex items-end justify-center p-3 sm:items-start sm:pt-[14vh]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <button
            type="button"
            aria-label={t("common.close")}
            className="absolute inset-0 bg-black/55 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={t("nav.search")}
            className="relative w-full max-w-xl overflow-hidden rounded-[28px] border border-white/10 bg-[rgb(14_14_22/0.92)] text-white shadow-[0_40px_100px_-20px_rgb(0_0_0/0.9)] backdrop-blur-2xl"
            initial={{ y: 40, scale: 0.96, rotateX: -12, opacity: 0 }}
            animate={{ y: 0, scale: 1, rotateX: 0, opacity: 1 }}
            exit={{ y: 30, scale: 0.97, opacity: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 24 }}
            style={{ transformPerspective: 1000 }}
          >
            <div className="flex items-center gap-3 border-b border-white/10 px-5">
              <SearchIcon size={18} className="text-white/50" />
              <input
                autoFocus
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setSel(0);
                }}
                placeholder={t("cmd.placeholder")}
                className="min-h-14 w-full bg-transparent text-base outline-none placeholder:text-white/40"
                aria-label={t("cmd.placeholder")}
              />
              <button
                type="button"
                onClick={onClose}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white/60 hover:bg-white/10"
                aria-label={t("common.close")}
              >
                <CloseIcon size={18} />
              </button>
            </div>
            <ul className="max-h-[56vh] overflow-y-auto p-2" role="listbox">
              {filtered.length === 0 && (
                <li className="px-4 py-6 text-center text-sm text-white/50">
                  {t("cmd.empty")}
                </li>
              )}
              {filtered.map((it, i) => (
                <li key={it.id} role="option" aria-selected={i === sel}>
                  {(i === 0 || filtered[i - 1]!.group !== it.group) && (
                    <p className="px-3 pb-1 pt-3 text-[0.7rem] font-semibold uppercase tracking-wider text-white/40">
                      {t(it.group === "pages" ? "cmd.pages" : "cmd.actions")}
                    </p>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => setSel(i)}
                    onClick={() => {
                      it.run();
                      onClose();
                    }}
                    className={`flex min-h-12 w-full items-center gap-3 rounded-2xl px-3 text-start text-[0.95rem] transition-colors ${i === sel ? "bg-white/10" : ""}`}
                  >
                    <span
                      className="flex h-8 w-8 items-center justify-center rounded-xl"
                      style={{
                        background: `color-mix(in srgb, ${it.color} 20%, transparent)`,
                        color: it.color,
                      }}
                    >
                      <it.icon size={17} />
                    </span>
                    {it.label}
                  </button>
                </li>
              ))}
            </ul>
            <p className="hidden border-t border-white/10 px-5 py-2.5 text-xs text-white/40 sm:block">
              {t("cmd.hint")}
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ---------------- About MediVox (tap the logo) ---------------- */

export function AboutSheet({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const bench = useMemo(() => (open ? runBenchmark() : null), [open]);
  const taps = useRef<number[]>([]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  const stats: [MessageKey, string][] = [
    ["about.s.rules", String(RULE_COUNT)],
    ["about.s.subs", String(SUBSTANCES.length)],
    ["about.s.kappa", bench ? bench.kappa.toFixed(2) : "–"],
    ["about.s.tests", "168"],
    ["about.s.langs", "16"],
    ["about.s.anatomy", "85"],
  ];
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[85] flex items-end justify-center sm:items-center sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <button
            type="button"
            aria-label={t("about.close")}
            className="absolute inset-0 bg-black/60 backdrop-blur-md"
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="about-title"
            className="relative max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-t-[32px] border border-white/10 bg-[#0b0b12] text-white shadow-[0_50px_120px_-30px_rgb(0_0_0/0.9)] sm:rounded-[32px]"
            initial={{ y: 80, rotateX: 14, scale: 0.96, opacity: 0 }}
            animate={{ y: 0, rotateX: 0, scale: 1, opacity: 1 }}
            exit={{ y: 60, opacity: 0, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 200, damping: 24 }}
            style={{ transformPerspective: 1200 }}
            data-testid="about-sheet"
          >
            <div className="relative overflow-hidden px-7 pb-8 pt-9 sm:px-10">
              <div
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_80%_at_80%_0%,rgb(124_58_237/0.45),transparent_60%),radial-gradient(50%_70%_at_0%_100%,rgb(219_39_119/0.25),transparent_70%)]"
                aria-hidden="true"
              />
              <button
                type="button"
                onClick={onClose}
                className="absolute end-4 top-4 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
                aria-label={t("about.close")}
              >
                <CloseIcon size={18} />
              </button>
              <div className="relative">
                <button
                  type="button"
                  aria-label="MediVox"
                  className="flex h-16 w-16 items-center justify-center rounded-[22px] bg-white/10 ring-1 ring-white/15"
                  onClick={() => {
                    // Easter egg: five quick taps on the capsule.
                    const now = Date.now();
                    taps.current = [
                      ...taps.current.filter((x) => now - x < 2000),
                      now,
                    ];
                    if (taps.current.length >= 5) {
                      taps.current = [];
                      fireEgg("logo");
                    }
                  }}
                >
                  <LogoMark size={40} />
                </button>
                <p className="mt-6 text-sm font-medium text-white/60">
                  {t("about.kicker")}
                </p>
                <h2
                  id="about-title"
                  className="display mt-2 text-[3rem] sm:text-[4.2rem]"
                >
                  {t("about.name")}
                </h2>
                <p className="mt-3 max-w-2xl text-lg leading-relaxed text-white/75">
                  {t("about.tagline")}
                </p>
              </div>
            </div>
            <div className="grid gap-px bg-white/10 sm:grid-cols-3">
              {stats.map(([k, v], i) => (
                <motion.div
                  key={k}
                  className="bg-[#0b0b12] px-6 py-5"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.15 + i * 0.05 }}
                >
                  <p className="font-serif text-4xl" dir="ltr">
                    {v}
                  </p>
                  <p className="mt-1 text-xs text-white/55">{t(k)}</p>
                </motion.div>
              ))}
            </div>
            <div className="grid gap-8 px-7 py-8 sm:grid-cols-2 sm:px-10">
              <section>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-white/45">
                  {t("about.what")}
                </h3>
                <ul className="mt-3 space-y-3 text-[0.95rem] leading-relaxed text-white/80">
                  {(
                    ["about.w1", "about.w2", "about.w3", "about.w4"] as const
                  ).map((k, i) => (
                    <li key={k} className="flex gap-3">
                      <span
                        className="mt-2 h-2 w-2 shrink-0 rounded-full"
                        style={{
                          background: [
                            "#a78bfa",
                            "#fb7185",
                            "#60a5fa",
                            "#fb923c",
                          ][i],
                        }}
                      />
                      {t(k)}
                    </li>
                  ))}
                </ul>
              </section>
              <section className="space-y-6">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-white/45">
                    {t("about.team")}
                  </h3>
                  <ul className="mt-3 space-y-2" dir="ltr">
                    <li className="flex justify-between gap-3">
                      <span className="font-medium">Muhammad Nabil</span>
                      <span className="mono text-sm text-white/55">
                        F23CSC009
                      </span>
                    </li>
                    <li className="flex justify-between gap-3">
                      <span className="font-medium">Muhammad Imran</span>
                      <span className="mono text-sm text-white/55">
                        S24CSC013
                      </span>
                    </li>
                  </ul>
                </div>
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-white/45">
                    {t("about.course")}
                  </h3>
                  <p className="mt-2">{t("about.courseName")}</p>
                </div>
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-white/45">
                    {t("about.stack")}
                  </h3>
                  <ul className="mt-3 flex flex-wrap gap-2" dir="ltr">
                    {[
                      "Next.js 16",
                      "React 19",
                      "TypeScript",
                      "Gemini Live",
                      "Gemini Flash",
                      "openFDA",
                      "three.js",
                      "BodyParts3D",
                      "Web Audio",
                      "Upstash",
                    ].map((s) => (
                      <li
                        key={s}
                        className="rounded-full border border-white/15 bg-white/[0.04] px-3 py-1 text-xs"
                      >
                        {s}
                      </li>
                    ))}
                  </ul>
                </div>
              </section>
            </div>
            <div className="border-t border-white/10 px-7 py-5 text-xs leading-relaxed text-white/45 sm:px-10">
              <p>
                {t("about.credits")}: {t("about.creditsText")}
              </p>
              <p className="mt-1" dir="ltr">
                {t("about.version")} {process.env.NEXT_PUBLIC_BUILD} ·{" "}
                {REFERENCE.length} reference cases
              </p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
