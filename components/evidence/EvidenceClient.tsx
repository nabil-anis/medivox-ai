"use client";

import dynamic from "next/dynamic";

// The benchmark is timed on the device, so it renders in the browser only.
export const EvidenceClient = dynamic(
  () => import("./EvidencePage").then((m) => m.EvidencePage),
  { ssr: false, loading: () => <div className="min-h-[80vh]" /> },
);
