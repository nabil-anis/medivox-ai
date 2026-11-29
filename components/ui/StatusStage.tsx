"use client";

export type StatusStageName = "recording" | "analyzing" | "explaining" | "resolving" | "comparing";

const STEPS: Record<StatusStageName, string[]> = {
  recording: ["mic", "pcm 16 kHz", "buffer"],
  analyzing: ["fft", "pitch · jitter · shimmer", "hnr"],
  explaining: ["numbers only", "gemini", "plain words"],
  resolving: ["names", "gemini identify", "generic ingredients"],
  comparing: ["openFDA labels", "gemini compare", "quote verified"],
};

/** A small pipeline readout that matches the real stage of an analysis (decorative; text is shown alongside). */
export function StatusStage({ stage }: { stage: StatusStageName }) {
  const steps = STEPS[stage];
  return (
    <div className="mono mx-auto flex w-full max-w-md items-center gap-2 text-[0.7rem] uppercase tracking-wider text-muted" aria-hidden="true" data-testid={`status-${stage}`} dir="ltr">
      {steps.map((s, i) => (
        <span key={s} className="flex flex-1 items-center gap-2">
          <span className="whitespace-nowrap rounded-full border border-border px-2 py-1" style={{ animation: `stage-pulse 1.4s ease-in-out ${i * 0.35}s infinite` }}>
            {s}
          </span>
          {i < steps.length - 1 && <span className="h-px flex-1 bg-border" />}
        </span>
      ))}
    </div>
  );
}
