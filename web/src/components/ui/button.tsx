import type { ButtonHTMLAttributes } from "react";

type Variant =
  | "primary"
  | "secondary"
  | "secondaryDark"
  | "royal"
  | "dark"
  | "pearl"
  | "ghostGold"
  | "text";

const styles: Record<Variant, string> = {
  primary:
    "rounded-full border border-[#E8C86A] bg-gold px-6 py-2.5 text-[16px] font-semibold text-[#0B1B2B] hover:bg-[#C9A227] disabled:border-[#E3DACB] disabled:bg-[#E3DACB] disabled:text-[#5F6B76]",
  secondary:
    "rounded-full border border-action/70 bg-transparent px-6 py-2.5 text-[16px] font-semibold text-action hover:bg-[#F0F4F8] disabled:border-[#E3DACB] disabled:text-[#5F6B76]",
  secondaryDark:
    "rounded-full border border-gold/60 bg-black/30 px-6 py-2.5 text-[16px] font-semibold text-gold hover:bg-white/10 disabled:border-white/20 disabled:text-white/40",
  royal:
    "rounded-full border border-gold/40 bg-tile-2 px-6 py-2.5 text-[16px] font-semibold text-cream hover:bg-midnight-soft disabled:border-white/15 disabled:text-white/35",
  dark:
    "rounded-utility border border-transparent bg-tile-2 px-4 py-2 text-sm font-semibold text-cream hover:bg-midnight-soft disabled:bg-[#E3DACB] disabled:text-[#5F6B76]",
  pearl:
    "rounded-pearl border border-[#D8C9B0] bg-pearl px-4 py-2 text-sm font-semibold text-ink hover:bg-white disabled:text-[#5F6B76]",
  ghostGold:
    "rounded-full border border-gold/60 bg-transparent px-6 py-2.5 text-[16px] font-semibold text-gold hover:bg-gold/10 disabled:border-white/20 disabled:text-white/40",
  text:
    "rounded-md bg-transparent px-1 py-1 text-[16px] font-semibold text-action hover:underline disabled:text-[#5F6B76]",
};

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      className={`focus-ring active-scale inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap transition-[background-color,border-color,color,transform] duration-200 disabled:cursor-not-allowed disabled:opacity-60 disabled:active:scale-100 ${styles[variant]} ${className}`}
      {...props}
    />
  );
}

export function ArrowIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      className={className}
    >
      <path
        d="M5 12h14m-5-5 5 5-5 5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
