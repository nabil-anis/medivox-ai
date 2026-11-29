"use client";

import dynamic from "next/dynamic";

// The engine measures real run times on the device, so it renders in the browser only (no server/client mismatch).
export const LabClient = dynamic(
  () => import("./LabPage").then((m) => m.LabPage),
  { ssr: false, loading: () => <div className="min-h-[80vh]" /> },
);
