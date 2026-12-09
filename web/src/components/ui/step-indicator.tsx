const STEPS = [
  "Chọn sự kiện",
  "Xác thực",
  "Chọn khu",
  "Chọn ghế",
  "Thanh toán",
] as const;

export function StepIndicator({
  current,
  dark = false,
}: {
  current: number;
  dark?: boolean;
}) {
  return (
    <nav aria-label="Tiến trình mua vé" className="overflow-x-auto">
      <ol className="flex min-w-max items-center gap-2">
        {STEPS.map((label, index) => {
          const step = index + 1;
          const active = step === current;
          const done = step < current;
          return (
            <li key={label} className="flex items-center gap-2">
              <span
                aria-current={active ? "step" : undefined}
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-bold transition-colors ${
                  active
                    ? "border-gold bg-gold text-[#0B1B2B]"
                    : done
                      ? dark
                        ? "border-gold/50 bg-gold/15 text-gold"
                        : "border-[#C99700]/50 bg-[#C99700]/10 text-[#8A6500]"
                      : dark
                        ? "border-white/20 text-white/50"
                        : "border-hairline bg-white text-[#5F6B76]"
                }`}
              >
                {done ? "✓" : step}
              </span>
              <span
                className={`hidden text-[10px] font-semibold uppercase tracking-[0.14em] sm:block ${
                  active
                    ? dark
                      ? "text-gold"
                      : "text-ink"
                    : dark
                      ? "text-white/50"
                      : "text-[#5F6B76]"
                }`}
              >
                {label}
              </span>
              {index < STEPS.length - 1 && (
                <span
                  aria-hidden="true"
                  className={`ml-1 h-px w-5 sm:w-8 ${
                    dark ? "bg-white/15" : "bg-hairline"
                  }`}
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
