import Image from "next/image";
import Link from "next/link";
import type { EventSummary } from "@/lib/api/types";
import { formatDateTime, formatMoney } from "@/lib/format";
import { accentInk, categoryAccent } from "@/lib/zones";
import { ArrowIcon } from "@/components/ui/button";

const FALLBACK_POSTER = "/images/my-dinh-hero.jpg";

export function EventCard({
  event,
  index = 0,
  featured = false,
}: {
  event: EventSummary;
  index?: number;
  featured?: boolean;
}) {
  const poster = event.poster_url ?? FALLBACK_POSTER;
  const saleOpen = new Date(event.sale_opens_at) <= new Date();
  const accent = categoryAccent(event.category, index);

  return (
    <Link
      href={`/events/${event.id}`}
      className={`focus-ring group relative flex h-full flex-col overflow-hidden rounded-card border border-hairline bg-white transition-all duration-300 hover:-translate-y-1 hover:border-[#C99700] ${
        featured ? "lg:col-span-2" : ""
      }`}
    >
      <span
        aria-hidden="true"
        className="absolute inset-x-0 top-0 z-10 h-1"
        style={{ backgroundColor: accent }}
      />

      <div
        className={`relative overflow-hidden bg-tile-2 ${
          featured ? "aspect-[2/1]" : "aspect-[16/10]"
        }`}
      >
        <Image
          src={poster}
          alt={event.name}
          fill
          sizes={
            featured
              ? "(min-width: 1024px) 66vw, 100vw"
              : "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          }
          className="object-cover transition-transform duration-700 group-hover:scale-[1.04]"
        />

        <div className="absolute left-4 right-4 top-4 flex flex-wrap items-start justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            <span
              className="rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em]"
              style={{ backgroundColor: accent, color: accentInk(accent) }}
            >
              {event.category ?? "Sự kiện"}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/35 px-3 py-1 text-[10px] font-medium text-white/90 backdrop-blur-sm">
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 rounded-full ${
                  saleOpen ? "bg-[#7BD88F]" : "bg-gold"
                }`}
              />
              {saleOpen ? "Đang mở bán" : "Sắp mở bán"}
            </span>
          </div>
          <span
            aria-hidden="true"
            className="font-display text-[42px] font-semibold leading-none text-white/20"
          >
            {String(index + 1).padStart(2, "0")}
          </span>
        </div>

        <span className="absolute bottom-4 left-4 max-w-[75%] truncate rounded-full bg-black/45 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-cream/85 backdrop-blur-sm">
          {event.venue}
        </span>
      </div>

      <div
        className={`flex flex-1 flex-col ${
          featured ? "p-6 sm:p-8" : "p-5 sm:p-6"
        }`}
      >
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-action">
          {formatDateTime(event.starts_at)}
        </p>
        <h3
          className={`mt-3 font-semibold leading-[1.1] tracking-[-0.03em] text-ink ${
            featured ? "text-[28px] sm:text-[34px]" : "text-[23px]"
          }`}
        >
          {event.name}
        </h3>
        {featured && event.description && (
          <p className="mt-3 line-clamp-2 max-w-[620px] text-sm leading-[1.6] text-ink-soft">
            {event.description}
          </p>
        )}
        <p className="mt-2 text-sm text-ink-soft">{event.venue}</p>

        <div className="mt-auto flex items-end justify-between gap-3 border-t border-hairline pt-5">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5F6B76]">
              Từ
            </p>
            <p className="mt-1 text-[20px] font-semibold text-ink">
              {formatMoney(event.min_price)}
            </p>
          </div>
          <span className="inline-flex min-h-11 items-center gap-2 rounded-full border border-action/40 px-4 text-sm font-semibold text-action transition-colors group-hover:bg-action group-hover:text-white">
            Xem vé
            <ArrowIcon className="h-4 w-4" />
          </span>
        </div>
      </div>
    </Link>
  );
}
