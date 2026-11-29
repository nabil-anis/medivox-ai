"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "../ui/hooks";

type Portal = { x: number; y: number; tone: string; href: string } | null;
const Ctx = createContext<(href: string, x: number, y: number, tone: string) => void>(() => {});

/**
 * Opening a tool: a disc of the tool's colour grows from the exact point you
 * tapped until it fills the screen, the next page loads underneath, then the
 * colour lifts away (transform and opacity only).
 */
export function PortalProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const reduced = useReducedMotion();
  const [portal, setPortal] = useState<Portal>(null);
  const [phase, setPhase] = useState<"grow" | "hold">("grow");
  const from = useRef(pathname);

  const go = useCallback(
    (href: string, x: number, y: number, tone: string) => {
      if (reduced) return router.push(href);
      from.current = pathname;
      setPhase("grow");
      setPortal({ href, x, y, tone });
    },
    [pathname, reduced, router],
  );

  // Once the new page is mounted, lift the colour away.
  useEffect(() => {
    if (portal && phase === "hold" && pathname !== from.current) {
      const id = setTimeout(() => setPortal(null), 60);
      return () => clearTimeout(id);
    }
  }, [pathname, portal, phase]);

  const size = typeof window !== "undefined" ? Math.hypot(window.innerWidth, window.innerHeight) * 2.2 : 3000;

  return (
    <Ctx.Provider value={go}>
      {children}
      <AnimatePresence>
        {portal && (
          <motion.div
            key="portal"
            className="pointer-events-none fixed z-[100] rounded-full"
            style={{ left: portal.x - size / 2, top: portal.y - size / 2, width: size, height: size, background: portal.tone }}
            initial={{ scale: 0, opacity: 1 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ opacity: 0, scale: 1.04, transition: { duration: 0.45, ease: [0.2, 0.8, 0.2, 1] } }}
            transition={{ duration: 0.5, ease: [0.7, 0, 0.2, 1] }}
            onAnimationComplete={() => {
              if (phase === "grow") {
                setPhase("hold");
                router.push(portal.href);
              }
            }}
          />
        )}
      </AnimatePresence>
    </Ctx.Provider>
  );
}

/** A link that opens its page through the colour portal (normal link for new tabs and keyboard). */
export function PortalLink({ href, tone, className, style, children, ...rest }: { href: string; tone: string; className?: string; style?: React.CSSProperties; children: React.ReactNode } & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href">) {
  const go = useContext(Ctx);
  return (
    <Link
      href={href}
      className={className}
      style={style}
      {...rest}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        const x = e.clientX || e.currentTarget.getBoundingClientRect().left + 40;
        const y = e.clientY || e.currentTarget.getBoundingClientRect().top + 40;
        go(href, x, y, tone);
      }}
    >
      {children}
    </Link>
  );
}
