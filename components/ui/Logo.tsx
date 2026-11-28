/** MediVox's own mark: a capsule whose seam is a sound wave. */
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <rect x="1" y="1" width="30" height="30" rx="9" fill="var(--accent)" />
      <rect x="6" y="10" width="20" height="12" rx="6" fill="none" stroke="#1F1E1D" strokeWidth="2" />
      <path d="M8.5 16h2.5l1.5-3 2 6 2-6 2 4.5 1.5-1.5h3.5" fill="none" stroke="#1F1E1D" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo({ name }: { name: string }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      <span className="font-serif text-[1.15rem] font-semibold tracking-tight">{name}</span>
    </span>
  );
}
