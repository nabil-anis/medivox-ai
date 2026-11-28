"use client";

import dynamic from "next/dynamic";
import { useReducedMotion, useWebGL } from "./hooks";

export type StatusStageName = "recording" | "analyzing" | "explaining" | "resolving" | "comparing";

// Loaded only when an analysis runs, so the main pages stay light.
const StatusCanvas = dynamic(() => import("./StatusCanvas"), { ssr: false, loading: () => <div className="h-[110px]" /> });

/** Small 3D animation that matches the current stage of a real analysis (decorative; text is shown alongside). */
export function StatusStage({ stage }: { stage: StatusStageName }) {
  const webgl = useWebGL();
  const reduced = useReducedMotion();
  if (!webgl) return null;
  return (
    <div className="mx-auto h-[110px] w-full max-w-[300px]" aria-hidden="true" data-testid={`status-${stage}`}>
      <StatusCanvas stage={stage} reduced={reduced} />
    </div>
  );
}
