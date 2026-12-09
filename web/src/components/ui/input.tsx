import type { InputHTMLAttributes, TextareaHTMLAttributes } from "react";

export function Input({
  className = "",
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`focus-ring min-h-11 w-full rounded-pearl border border-[#D8C9B0] bg-cream px-5 py-3 text-[17px] font-normal text-ink placeholder:text-[#7C8794] transition-colors focus:border-gold-deep focus:ring-2 focus:ring-gold/30 disabled:bg-parchment disabled:text-[#5F6B76] ${className}`}
      {...props}
    />
  );
}

export function Textarea({
  className = "",
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={`focus-ring min-h-24 w-full rounded-pearl border border-[#D8C9B0] bg-cream px-5 py-3 text-sm font-normal text-ink placeholder:text-[#7C8794] transition-colors focus:border-gold-deep focus:ring-2 focus:ring-gold/30 disabled:bg-parchment ${className}`}
      {...props}
    />
  );
}
