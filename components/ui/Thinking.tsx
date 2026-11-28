export function Thinking({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2 text-muted" role="status" aria-live="polite">
      <span className="flex gap-1" aria-hidden="true">
        <span className="vc-dot h-1.5 w-1.5 rounded-full bg-accent" />
        <span className="vc-dot h-1.5 w-1.5 rounded-full bg-accent [animation-delay:0.15s]" />
        <span className="vc-dot h-1.5 w-1.5 rounded-full bg-accent [animation-delay:0.3s]" />
      </span>
      <span className="text-sm">{label}…</span>
    </div>
  );
}
