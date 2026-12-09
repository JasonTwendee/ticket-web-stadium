import { ZONE_LABELS, ZONE_ORDER, zoneAccent } from "@/lib/zones";

export function ZoneRibbon({
  dark = false,
  className = "",
}: {
  dark?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`grid grid-cols-2 gap-px overflow-hidden rounded-card border sm:grid-cols-3 lg:grid-cols-6 ${
        dark
          ? "border-[#C99700]/25 bg-[#C99700]/25"
          : "border-hairline bg-hairline"
      } ${className}`}
    >
      {ZONE_ORDER.map((code) => (
        <div
          key={code}
          className={`flex items-center gap-3 px-4 py-3 ${
            dark ? "bg-tile-1" : "bg-white"
          }`}
        >
          <span
            aria-hidden="true"
            className="h-8 w-1 shrink-0 rounded-full"
            style={{ backgroundColor: zoneAccent(code) }}
          />
          <div className="min-w-0">
            <p
              className={`text-[10px] font-semibold uppercase tracking-[0.16em] ${
                dark ? "text-gold" : "text-action"
              }`}
            >
              {code}
            </p>
            <p
              className={`truncate text-sm ${
                dark ? "text-cream/80" : "text-ink"
              }`}
            >
              {ZONE_LABELS[code] ?? code}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}
