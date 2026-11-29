import { useId } from "react";

/** MediVox's mark: a glass capsule whose seam is a sound wave (lapis to teal). */
export function LogoMark({ size = 28 }: { size?: number }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3B54E6" />
          <stop offset="1" stopColor="#1BA39C" />
        </linearGradient>
        <linearGradient id={`s${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.45" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="30" height="30" rx="9.5" fill={`url(#g${id})`} />
      <rect x="1" y="1" width="30" height="30" rx="9.5" fill={`url(#s${id})`} />
      <rect x="6" y="10" width="20" height="12" rx="6" fill="none" stroke="#fff" strokeWidth="2" />
      <path d="M8.5 16h2.5l1.5-3 2 6 2-6 2 4.5 1.5-1.5h3.5" fill="none" stroke="#F5B94A" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo({ name }: { name: string }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      <span className="font-serif text-[1.15rem] font-bold tracking-tight">{name}</span>
    </span>
  );
}
