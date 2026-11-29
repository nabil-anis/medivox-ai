"use client";

import { motion } from "motion/react";
import { useEffect } from "react";

// The first page load is shown immediately (good for Largest Contentful Paint);
// later navigations get a short fade and rise (transform and opacity only).
let firstLoad = true;

export default function Template({ children }: { children: React.ReactNode }) {
  const initial = firstLoad ? false : { opacity: 0, y: 16 };
  useEffect(() => {
    firstLoad = false;
  }, []);
  return (
    <motion.div className="flex min-h-0 flex-1 flex-col" initial={initial} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", stiffness: 300, damping: 30, mass: 0.8 }}>
      {children}
    </motion.div>
  );
}
