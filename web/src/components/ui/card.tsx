import type { HTMLAttributes, ReactNode } from "react";

export function Card({
  className = "",
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`relative rounded-card border border-hairline bg-white p-6 transition-colors ${className}`}
      {...props}
    />
  );
}

export function Alert({
  tone = "info",
  children,
}: {
  tone?: "info" | "error" | "success";
  children: ReactNode;
}) {
  const toneClass =
    tone === "error"
      ? "border-l-[#B3261E] bg-[#FFF1F2] text-[#8B1A12]"
      : tone === "success"
        ? "border-l-[#2E7D32] bg-[#F3FAF5] text-[#1D5B34]"
        : "border-l-gold bg-cream text-ink";
  return (
    <div
      role="alert"
      className={`flex gap-3 rounded-card border border-hairline border-l-4 px-5 py-4 text-sm leading-[1.5] ${toneClass}`}
    >
      <span
        aria-hidden="true"
        className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-current"
      />
      <span>{children}</span>
    </div>
  );
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="eyebrow text-[#5F6B76]">{children}</p>;
}

export function SectionHeading({
  eyebrow,
  title,
  copy,
  align = "left",
  dark = false,
}: {
  eyebrow?: string;
  title: string;
  copy?: string;
  align?: "left" | "center";
  dark?: boolean;
}) {
  return (
    <div
      className={
        align === "center" ? "mx-auto max-w-text text-center" : "max-w-text"
      }
    >
      {eyebrow && (
        <p className={`eyebrow ${dark ? "text-gold" : "text-action"}`}>
          {eyebrow}
        </p>
      )}
      <h2 className={`display-lg mt-4 ${dark ? "text-white" : "text-ink"}`}>
        {title}
      </h2>
      <span
        aria-hidden="true"
        className={`mt-5 block h-px w-14 bg-[#C99700]/70 ${
          align === "center" ? "mx-auto" : ""
        }`}
      />
      {copy && (
        <p
          className={`mt-5 max-w-[720px] text-[17px] leading-[1.55] tracking-[-0.374px] ${
            dark ? "text-cream/70" : "text-ink-soft"
          } ${align === "center" ? "mx-auto" : ""}`}
        >
          {copy}
        </p>
      )}
    </div>
  );
}
