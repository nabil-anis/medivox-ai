/** Skeleton loaders (shown instead of spinners while results load). */
export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`skeleton ${className}`} aria-hidden="true" />;
}

export function ResultSkeleton({ label }: { label: string }) {
  return (
    <div className="space-y-3" role="status" aria-live="polite" aria-label={label}>
      <p className="text-sm text-muted">{label}…</p>
      <Skeleton className="h-6 w-2/3" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-5/6" />
      <div className="grid grid-cols-2 gap-2 pt-1 sm:grid-cols-3">
        <Skeleton className="h-16" />
        <Skeleton className="h-16" />
        <Skeleton className="h-16" />
      </div>
    </div>
  );
}
