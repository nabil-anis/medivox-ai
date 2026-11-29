"use client";

import {
  motion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from "motion/react";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import type { MessageKey } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { RULE_COUNT } from "@/lib/pharm/engine";
import { useActiveProfile, useData } from "@/lib/store/store";
import { detectTrends } from "@/lib/trends";
import { PortalLink } from "../fx/PortalTransition";
import { Reveal, Tilt } from "../fx/Tilt";
import { NoorLive } from "../noor/NoorLive";
import { useReducedMotion } from "../ui/hooks";
import { FlaskIcon, MicIcon, PillIcon, SparkIcon } from "../ui/icons";
import { TrendAlertNote } from "../voice/TrendPanel";

const StoryScene = dynamic(() => import("./StoryScene"), { ssr: false });

type Icon = (p: { size?: number; className?: string }) => React.ReactElement;
type Tool = {
  n: string;
  from: string;
  to: string;
  icon: Icon;
  title: MessageKey;
  state: MessageKey;
  text: MessageKey;
  bullets: MessageKey[];
  cta: MessageKey;
  href: string;
  testid: string;
};

const TOOLS: Tool[] = [
  {
    n: "01",
    from: "#7c3aed",
    to: "#4338ca",
    icon: SparkIcon,
    title: "h2.t.noorTitle",
    state: "h2.t.noorState",
    text: "h2.t.noorText",
    bullets: ["h2.t.noorB1", "h2.t.noorB2", "h2.t.noorB3"],
    cta: "h2.t.noorCta",
    href: "/assistant",
    testid: "row-noor",
  },
  {
    n: "02",
    from: "#dc2626",
    to: "#be185d",
    icon: PillIcon,
    title: "h2.t.medTitle",
    state: "h2.t.medState",
    text: "h2.t.medText",
    bullets: ["h2.t.medB1", "h2.t.medB2", "h2.t.medB3"],
    cta: "h2.t.medCta",
    href: "/medicines",
    testid: "row-medicines",
  },
  {
    n: "03",
    from: "#1d4ed8",
    to: "#0e7490",
    icon: FlaskIcon,
    title: "h2.t.labTitle",
    state: "h2.t.labState",
    text: "h2.t.labText",
    bullets: ["h2.t.labB1", "h2.t.labB2", "h2.t.labB3"],
    cta: "h2.t.labCta",
    href: "/lab",
    testid: "row-lab",
  },
  {
    n: "04",
    from: "#c2410c",
    to: "#9a3412",
    icon: MicIcon,
    title: "h2.t.voiceTitle",
    state: "h2.t.voiceState",
    text: "h2.t.voiceText",
    bullets: ["h2.t.voiceB1", "h2.t.voiceB2", "h2.t.voiceB3"],
    cta: "h2.t.voiceCta",
    href: "/voice",
    testid: "row-voice",
  },
];

const PHASES = [
  { title: "story.1.title", sub: "story.1.sub", range: [0, 0.2] },
  { title: "story.2.title", sub: "story.2.sub", range: [0.24, 0.46] },
  { title: "story.3.title", sub: "story.3.sub", range: [0.5, 0.7] },
  { title: "story.4.title", sub: "story.4.sub", range: [0.74, 1] },
] as const;

function useOnScreen<T extends Element>() {
  const ref = useRef<T>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setOn(!!e?.isIntersecting), {
      rootMargin: "100px",
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, on] as const;
}

/** One line of the story: rises in, holds, then lifts away as you scroll. */
function Phase({
  progress,
  range,
  first,
  title,
  sub,
  children,
}: {
  progress: MotionValue<number>;
  range: readonly [number, number];
  first: boolean;
  title: string;
  sub: string;
  children?: React.ReactNode;
}) {
  const [a, b] = range;
  // The first line of the story is the page's main heading.
  const Heading = first ? "h1" : "h2";
  const opacity = useTransform(
    progress,
    first ? [a, b - 0.06, b] : [a - 0.04, a + 0.04, b - 0.05, b],
    first ? [1, 1, 0] : [0, 1, 1, b >= 1 ? 1 : 0],
  );
  const y = useTransform(
    progress,
    first ? [a, b] : [a - 0.04, a + 0.04, b - 0.05, b],
    first ? [0, -60] : [70, 0, 0, b >= 1 ? 0 : -70],
  );
  const rotateX = useTransform(
    progress,
    first ? [a, b] : [a - 0.04, a + 0.04],
    first ? [0, 30] : [-40, 0],
  );
  return (
    <motion.div
      className="absolute inset-x-0 bottom-[14%] px-6 sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 sm:px-16 lg:max-w-[52%]"
      style={{ opacity, y, rotateX, transformPerspective: 900 }}
    >
      <Heading className={`display ${first ? "text-[4.4rem] sm:text-[8.5rem]" : "text-[2.7rem] sm:text-[5rem]"} leading-[0.92] text-white`}
      >
        {title}
      </Heading>
      <p className="mt-5 max-w-lg text-lg leading-relaxed text-white/70 sm:text-xl">
        {sub}
      </p>
      {children}
    </motion.div>
  );
}

/** Home part 1: a pinned stage. Scrolling opens the capsule and tells the story. */
function Story() {
  const { t } = useI18n();
  const reduced = useReducedMotion();
  const track = useRef<HTMLElement>(null);
  const [stageRef, onScreen] = useOnScreen<HTMLDivElement>();
  const { scrollYProgress } = useScroll({
    target: track,
    offset: ["start start", "end end"],
  });
  const progress = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 26,
    mass: 0.4,
  });
  const bar = useTransform(progress, [0, 1], ["0%", "100%"]);
  const hint = useTransform(progress, [0, 0.06], [1, 0]);
  const [webgl, setWebgl] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setWebgl(true), 250);
    return () => clearTimeout(id);
  }, []);

  return (
    <section
      ref={track}
      className={reduced ? "" : "h-[420vh]"}
      aria-label="MediVox"
    >
      <div
        ref={stageRef}
        className={`${reduced ? "relative h-[100svh]" : "sticky top-0 h-[100svh]"} overflow-hidden`}
      >
        <div className="hero-stage absolute inset-x-2 bottom-2 top-[4.6rem] overflow-hidden rounded-[36px] sm:inset-x-4 sm:top-[5.5rem]">
          <span className="hero-frame" aria-hidden="true" />
          {webgl && (
            <motion.div
              className="absolute inset-0"
              aria-hidden="true"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 1.2, ease: [0.2, 0.8, 0.2, 1] }}
            >
              <StoryScene progress={progress} active={onScreen} />
            </motion.div>
          )}
          <div className="pointer-events-none absolute inset-0 z-10">
            {PHASES.map((ph, i) => (
              <Phase
                key={ph.title}
                progress={reduced ? scrollYProgress : progress}
                range={ph.range}
                first={i === 0}
                title={t(ph.title)}
                sub={t(ph.sub)}
              >
                {i === 3 && (
                  <div className="pointer-events-auto mt-8 flex flex-wrap gap-3">
                    <PortalLink
                      href="/assistant"
                      tone="#7c3aed"
                      className="inline-flex min-h-12 items-center rounded-full bg-white px-6 font-semibold text-[#0b0b10] shadow-[0_18px_40px_-12px_rgb(124_58_237/0.7)] transition-transform hover:-translate-y-0.5"
                    >
                      {t("hero.cta.noor")}
                    </PortalLink>
                    <PortalLink
                      href="/lab"
                      tone="#1d4ed8"
                      className="inline-flex min-h-12 items-center rounded-full border border-white/15 bg-white/[0.06] px-6 font-semibold text-white transition-transform hover:-translate-y-0.5"
                    >
                      {t("hero.cta.lab")}
                    </PortalLink>
                  </div>
                )}
              </Phase>
            ))}
          </div>
          {/* Scroll progress along the top edge, and a hint to start. */}
          <motion.div
            className="absolute inset-x-0 top-0 z-20 h-[3px] origin-left bg-gradient-to-r from-violet-400 via-pink-400 to-orange-400"
            style={{ width: bar }}
            aria-hidden="true"
          />
          <motion.p
            className="absolute bottom-6 start-1/2 z-20 flex -translate-x-1/2 flex-col items-center gap-2 text-xs font-medium uppercase tracking-[0.2em] text-white/55 rtl:translate-x-1/2"
            style={{ opacity: hint }}
          >
            {t("story.scroll")}
            <motion.span
              className="block h-8 w-px bg-white/40"
              animate={{ scaleY: [0.3, 1, 0.3], originY: 0 }}
              transition={{ duration: 1.6, repeat: Infinity }}
            />
          </motion.p>
        </div>
      </div>
    </section>
  );
}

function ToolCard({
  tool,
  params,
}: {
  tool: Tool;
  params: Record<string, string>;
}) {
  const { t } = useI18n();
  return (
    <Tilt className="h-full rounded-[32px]" max={10}>
      <PortalLink
        href={tool.href}
        tone={tool.from}
        data-testid={tool.testid}
        className="tool-card group preserve-3d relative flex h-full flex-col overflow-hidden rounded-[32px] p-7 sm:p-9"
        style={{ "--from": tool.from, "--to": tool.to } as React.CSSProperties}
      >
        <span
          className="sheen pointer-events-none absolute inset-0"
          aria-hidden="true"
        />
        <span
          className="depth-1 pointer-events-none absolute -end-6 -top-10 font-serif text-[11rem] leading-none text-white/10"
          aria-hidden="true"
        >
          {tool.n}
        </span>
        <span className="depth-3 flex h-16 w-16 items-center justify-center rounded-[20px] bg-white/20 shadow-[0_14px_28px_-10px_rgb(0_0_0/0.45)] ring-1 ring-white/30">
          <tool.icon size={30} />
        </span>
        <span className="depth-2 mt-8 font-serif text-[2.6rem] leading-[1.02] sm:text-[3.2rem]">
          {t(tool.title)}
        </span>
        <span className="depth-1 mt-2 text-sm font-semibold text-white/90">
          {t(tool.state, params)}
        </span>
        <span className="depth-1 mt-4 max-w-md text-[1.02rem] leading-relaxed text-white/85">
          {t(tool.text, params)}
        </span>
        <ul className="depth-1 mt-6 flex flex-wrap gap-2 text-sm">
          {tool.bullets.map((b) => (
            <li
              key={b}
              className="rounded-full bg-white/15 px-3 py-1.5 ring-1 ring-white/20"
            >
              {t(b)}
            </li>
          ))}
        </ul>
        <span
          className="depth-2 mt-auto inline-flex w-fit items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold"
          style={{ color: tool.to }}
        >
          {t(tool.cta)}{" "}
          <span className="inline-block transition-transform group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1">
            →
          </span>
        </span>
      </PortalLink>
    </Tilt>
  );
}

/** Home part 2: the four tools slide sideways while you scroll down. */
function Gallery() {
  const { t, lang } = useI18n();
  const reduced = useReducedMotion();
  const track = useRef<HTMLElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const [shift, setShift] = useState(0);
  const { scrollYProgress } = useScroll({
    target: track,
    offset: ["start start", "end end"],
  });
  const smooth = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 28,
    mass: 0.4,
  });
  const x = useTransform(
    smooth,
    [0.05, 0.95],
    [0, lang === "ur" ? shift : -shift],
  );
  const params = { rules: String(RULE_COUNT) };
  useEffect(() => {
    const measure = () =>
      setShift(
        Math.max(0, (row.current?.scrollWidth ?? 0) - window.innerWidth + 48),
      );
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  if (reduced)
    return (
      <section className="mx-auto max-w-7xl px-4 py-16">
        <h2 className="display text-[2.6rem]">{t("gallery.title")}</h2>
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {TOOLS.map((tool) => (
            <div key={tool.href} className="min-h-[460px]">
              <ToolCard tool={tool} params={params} />
            </div>
          ))}
        </div>
      </section>
    );

  return (
    <section
      ref={track}
      className="relative h-[340vh]"
      aria-labelledby="gallery-title"
    >
      <div className="sticky top-0 flex h-[100svh] flex-col justify-center overflow-hidden">
        <div className="mx-auto w-full max-w-7xl px-5 sm:px-8">
          <h2
            id="gallery-title"
            className="display text-[2.6rem] sm:text-[4.2rem]"
          >
            {t("gallery.title")}
          </h2>
          <p className="mt-2 text-muted">{t("gallery.sub")}</p>
        </div>
        <motion.div
          ref={row}
          style={{ x }}
          className="mt-8 flex gap-6 px-5 sm:px-8"
        >
          {TOOLS.map((tool, i) => (
            <motion.div
              key={tool.href}
              className="h-[min(62vh,560px)] w-[86vw] shrink-0 sm:w-[560px]"
              initial={{ opacity: 0, y: 80, rotateY: -25 }}
              whileInView={{ opacity: 1, y: 0, rotateY: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{
                delay: i * 0.08,
                type: "spring",
                stiffness: 100,
                damping: 18,
              }}
              style={{ transformPerspective: 1200 }}
            >
              <ToolCard tool={tool} params={params} />
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}

export function HomePage() {
  const { t } = useI18n();
  const profile = useActiveProfile();
  const { settings } = useData();
  const alerts = settings.trendAlerts
    ? detectTrends(profile.voiceSessions)
    : [];

  return (
    <div className="-mt-20 w-full sm:-mt-24">
      <Story />
      {alerts.length > 0 && (
        <div className="mx-auto mt-6 max-w-3xl px-4">
          <TrendAlertNote alerts={alerts} />
        </div>
      )}
      <Gallery />
      <div className="mx-auto max-w-7xl px-3 pb-10 sm:px-6">
        <Reveal className="pt-12">
          <section aria-label={t("h2.noorSection")}>
            <NoorLive variant="hero" />
          </section>
        </Reveal>
      </div>
    </div>
  );
}
