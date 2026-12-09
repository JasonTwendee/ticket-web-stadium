"use client";

import { useMemo, useState } from "react";
import { EventCard } from "@/features/event/event-card";
import { ArrowIcon } from "@/components/ui/button";
import type { EventSummary } from "@/lib/api/types";
import { categoryAccent } from "@/lib/zones";

export function EventDirectory({ events }: { events: EventSummary[] }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Tất cả");

  const categories = useMemo(
    () => [
      "Tất cả",
      ...Array.from(
        new Set(events.map((event) => event.category ?? "Khác")),
      ),
    ],
    [events],
  );

  const filtered = useMemo(() => {
    const term = query.trim().toLocaleLowerCase("vi");
    return events.filter((event) => {
      const matchesCategory =
        category === "Tất cả" || (event.category ?? "Khác") === category;
      const haystack = [event.name, event.description, event.venue, event.category]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase("vi");
      return matchesCategory && (!term || haystack.includes(term));
    });
  }, [category, events, query]);

  return (
    <div className="mt-9">
      <div className="flex flex-col gap-4 rounded-card border border-hairline bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <label className="relative flex-1">
          <span className="sr-only">Tìm sự kiện</span>
          <svg
            aria-hidden="true"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#8A6500]"
          >
            <circle
              cx="11"
              cy="11"
              r="7"
              stroke="currentColor"
              strokeWidth="1.7"
            />
            <path
              d="m16.5 16.5 4 4"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
            />
          </svg>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Tìm theo tên sự kiện, nghệ sĩ, địa điểm…"
            className="focus-ring min-h-11 w-full rounded-full border border-[#D8C9B0] bg-cream pl-11 pr-4 text-sm text-ink outline-none transition-colors placeholder:text-[#7C8794] focus:border-gold-deep focus:ring-2 focus:ring-gold/30"
          />
        </label>
        <p
          aria-live="polite"
          className="shrink-0 text-xs font-semibold uppercase tracking-[0.12em] text-[#3B4A5A]"
        >
          {filtered.length.toLocaleString("vi-VN")} /{" "}
          {events.length.toLocaleString("vi-VN")} sự kiện
        </p>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {categories.map((item, index) => {
          const active = item === category;
          const accent =
            item === "Tất cả" ? "#C99700" : categoryAccent(item, index);
          return (
            <button
              key={item}
              type="button"
              aria-pressed={active}
              onClick={() => setCategory(item)}
              className={`focus-ring inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors ${
                active
                  ? "border-tile-1 bg-tile-1 text-gold"
                  : "border-hairline bg-white text-[#3B4A5A] hover:border-[#C99700] hover:text-ink"
              }`}
            >
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: accent }}
              />
              {item}
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="mt-8 rounded-card border border-hairline bg-white p-10 text-center">
          <p className="text-[22px] font-semibold text-ink">
            Không tìm thấy sự kiện phù hợp.
          </p>
          <p className="mt-2 text-sm text-ink-soft">
            Thử từ khóa khác hoặc chọn “Tất cả”.
          </p>
          <button
            type="button"
            className="focus-ring mt-5 inline-flex min-h-11 items-center gap-2 rounded-full border border-action/60 px-5 text-sm font-semibold text-action hover:bg-[#F0F4F8]"
            onClick={() => {
              setQuery("");
              setCategory("Tất cả");
            }}
          >
            Xóa bộ lọc
            <ArrowIcon className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((event, index) => (
            <EventCard
              key={event.id}
              event={event}
              index={index}
              featured={filtered.length > 1 && index === 0}
            />
          ))}
        </div>
      )}
    </div>
  );
}
