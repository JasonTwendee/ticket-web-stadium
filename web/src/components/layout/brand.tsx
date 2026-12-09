export function BrandMark({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect
        x="3.25"
        y="5.25"
        width="25.5"
        height="21.5"
        rx="5.25"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M9 19.5c1.9-4.1 4.2-6.2 7-6.2s5.1 2.1 7 6.2"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M8.5 22.25h15"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="16" cy="16.4" r="1.65" fill="currentColor" />
    </svg>
  );
}

export function BrandSeal({
  year = "2026",
  className = "",
}: {
  year?: string;
  className?: string;
}) {
  return (
    <div
      className={`flex h-24 w-24 flex-col items-center justify-center rounded-full border border-gold/60 bg-tile-1 text-center ${className}`}
    >
      <span className="text-[9px] font-semibold uppercase tracking-[0.2em] text-gold/70">
        Official
      </span>
      <span className="font-display text-2xl font-semibold leading-none text-gold">
        {year}
      </span>
      <span className="mt-1 text-[8px] font-semibold uppercase tracking-[0.16em] text-cream/60">
        Mỹ Đình
      </span>
    </div>
  );
}
