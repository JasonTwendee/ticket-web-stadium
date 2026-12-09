import Link from "next/link";
import type { Event, Zone } from "@/lib/api/types";
import { formatMoney } from "@/lib/format";
import { zoneAccent } from "@/lib/zones";

const ZONE_POSITIONS: Record<string, string> = {
  A: "left-[18%] top-[10%] h-[18%] w-[64%]",
  B: "bottom-[8%] left-[18%] h-[18%] w-[64%]",
  C: "left-[2%] top-[34%] h-[34%] w-[15%]",
  D: "right-[2%] top-[34%] h-[34%] w-[15%]",
  VIP: "left-[30%] top-[35%] h-[12%] w-[40%]",
  GA: "bottom-[31%] left-[30%] h-[13%] w-[40%]",
};

function positionFor(zone: Zone, index: number) {
  return (
    ZONE_POSITIONS[zone.code] ??
    `left-[${20 + (index % 3) * 20}%] top-[60%] h-[12%] w-[16%]`
  );
}

export function StadiumMap3D({
  event,
  preview = false,
  saleOpen = true,
}: {
  event: Event;
  preview?: boolean;
  saleOpen?: boolean;
}) {
  return (
    <div className="stadium-scene relative overflow-hidden rounded-card border border-[#C99700]/40 bg-[#07121C] p-4 sm:p-7">
      <div className="absolute inset-x-0 top-0 h-0.5 bg-gold" />
      <div className="relative mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[#D8C3A5]">
        <span className="font-semibold uppercase tracking-[0.18em] text-gold">
          Sơ đồ 3D
        </span>
        <span>
          {preview
            ? "Chạm vào khu vé để bắt đầu mua"
            : "Chạm vào khu vé để chọn chỗ"}
        </span>
      </div>

      <div className="stadium-floor relative mx-auto aspect-[16/10] w-full max-w-[780px]">
        <div className="stadium-stage absolute left-1/2 top-0 flex h-[11%] w-[62%] -translate-x-1/2 items-center justify-center rounded-[50%] border border-[#D4AF37]/50 bg-[#0B1B2B] text-[10px] font-semibold uppercase tracking-[0.18em] text-[#D4AF37] sm:text-xs">
          Sân khấu
        </div>
        <div className="stadium-field absolute left-1/2 top-[18%] h-[56%] w-[66%] -translate-x-1/2 rounded-[50%] border border-[#C99700]/35 bg-[#0F3D2E]/85" />

        {event.zones.map((zone, index) => {
          const soldOut = zone.available === 0;
          const accent = zoneAccent(zone.code);
          const position = positionFor(zone, index);
          return (
            <Link
              key={zone.id}
              href={
                preview
                  ? saleOpen
                    ? `/queue?event=${event.id}`
                    : `/events/${event.id}#hang-ve`
                  : soldOut
                    ? `/events/${event.id}#hang-ve`
                    : `/seats/${zone.id}`
              }
              aria-disabled={soldOut}
              aria-label={`${zone.code} · ${zone.name} · ${formatMoney(zone.price)}`}
              style={{
                backgroundColor: `${accent}${soldOut ? "55" : "DD"}`,
                borderColor: accent,
              }}
              className={`stadium-zone absolute ${position} flex flex-col items-center justify-center rounded-[10px] border px-1 text-center text-white transition-transform ${
                soldOut
                  ? "cursor-not-allowed opacity-55"
                  : "hover:brightness-110"
              }`}
            >
              <span className="text-[10px] font-bold uppercase tracking-[0.12em] sm:text-xs">
                {zone.code}
              </span>
              <span className="mt-0.5 hidden text-[9px] leading-tight text-white/85 sm:block">
                {soldOut ? "Hết vé" : formatMoney(zone.price)}
              </span>
            </Link>
          );
        })}
      </div>

      <div className="relative mt-4 flex flex-wrap items-center justify-center gap-3 text-[10px] text-[#D8C3A5]">
        {event.zones.map((zone) => (
          <span key={zone.id} className="inline-flex items-center gap-1.5">
            <span
              className="h-2 w-2 rounded-sm"
              style={{ backgroundColor: zoneAccent(zone.code) }}
            />
            {zone.name}
          </span>
        ))}
      </div>
    </div>
  );
}
