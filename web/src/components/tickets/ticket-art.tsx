import { formatDateTime } from "@/lib/format";
import { BrandMark } from "@/components/layout/brand";

function Barcode() {
  const bars = [3, 1, 2, 1, 4, 2, 1, 3, 1, 2, 4, 1, 2, 3, 1, 2, 1, 4, 2, 1, 3];
  let x = 0;
  return (
    <svg
      viewBox="0 0 120 36"
      className="h-9 w-32 text-ink"
      aria-hidden="true"
    >
      {bars.map((width, index) => {
        const bar = (
          <rect
            key={index}
            x={x}
            y={index % 3 === 0 ? 0 : 3}
            width={width}
            height={index % 3 === 0 ? 36 : 30}
            fill="currentColor"
          />
        );
        x += width + 2;
        return bar;
      })}
    </svg>
  );
}

export function TicketArt({
  eventName,
  venue,
  startsAt,
  zone,
  seat,
}: {
  eventName: string;
  venue: string;
  startsAt: string;
  zone?: string;
  seat?: string;
}) {
  return (
    <div className="product-shadow mx-auto w-full max-w-[560px] overflow-hidden rounded-card border border-[#C99700]/40 bg-pearl text-ink">
      <div className="h-1.5 bg-gold" />
      <div className="flex items-stretch">
        <div className="flex w-[82px] shrink-0 flex-col items-center justify-between border-r border-dashed border-gold/30 bg-tile-1 px-2 py-5 text-cream">
          <span className="rotate-180 text-[9px] font-semibold uppercase tracking-[0.22em] text-gold/70 [writing-mode:vertical-rl]">
            Admit one
          </span>
          <BrandMark className="h-8 w-8 text-gold" />
          <span className="text-[8px] font-semibold uppercase tracking-[0.16em] text-cream/40">
            2026
          </span>
        </div>

        <div className="min-w-0 flex-1 p-5 sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="eyebrow text-action">Vé điện tử · Mỹ Đình</p>
              <p className="display-lg mt-3 text-[clamp(1.5rem,4vw,2.2rem)] leading-[1.05]">
                {eventName}
              </p>
            </div>
            <span className="shrink-0 rounded-full border border-gold/50 bg-gold/10 px-3 py-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#8A6500]">
              Official
            </span>
          </div>

          <p className="mt-3 text-sm text-ink-soft">{venue}</p>

          <div className="mt-6 grid grid-cols-2 gap-4 border-t border-hairline pt-4 text-sm">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8A6500]">
                Thời gian
              </p>
              <p className="mt-1 font-semibold">{formatDateTime(startsAt)}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8A6500]">
                Khu / ghế
              </p>
              <p className="mt-1 font-semibold">
                {zone ?? "Chọn tại sơ đồ"} {seat ? `· ${seat}` : ""}
              </p>
            </div>
          </div>

          <div className="mt-6 flex items-end justify-between gap-4 border-t border-dashed border-hairline pt-4">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8A6500]">
                Mã vé
              </p>
              <p className="mt-1 font-mono text-xs text-ink-soft">
                Vé điện tử · 2026
              </p>
            </div>
            <Barcode />
          </div>
        </div>
      </div>
    </div>
  );
}
