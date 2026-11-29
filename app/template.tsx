"use client";

import { motion } from "motion/react";
import { useEffect } from "react";

// The first page load is shown immediately (good for Largest Contentful Paint);
// later navigations get a short fade and rise (transform and opacity only).
let firstLoad = true;

export default function Template({ children }: { children: React.ReactNode }) {
  const initial = firstLoad ? false : { opacity: 0, y: 48, rotateX: 9, scale: 0.97 };
  useEffect(() => {
    firstLoad = false;
  }, []);
  return (
    <motion.div className="flex min-h-0 flex-1 flex-col" style={{ transformPerspective: 1600, transformOrigin: "50% 0%" }} initial={initial} animate={{ opacity: 1, y: 0, rotateX: 0, scale: 1 }} transition={{ type: "spring", stiffness: 140, damping: 20, mass: 0.9 }}>
      {children}
    </motion.div>
  );
}
