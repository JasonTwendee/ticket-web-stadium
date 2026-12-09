"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Alert, SectionHeading } from "@/components/ui/card";
import { ArrowIcon } from "@/components/ui/button";
import { StepIndicator } from "@/components/ui/step-indicator";
import { StadiumMap3D } from "@/components/event/stadium-map-3d";
import { ZoneRibbon } from "@/components/event/zone-ribbon";
import { Skeleton } from "@/components/ui/loading";
import { api } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import type { Event } from "@/lib/api/types";
import { EVENT_ID } from "@/lib/config";
import { formatMoney } from "@/lib/format";
import { KEYS, readSession } from "@/lib/session";
import { accentInk, withAlpha, zoneAccent } from "@/lib/zones";

export default function SeatsPage() {
  const router = useRouter();
  const [event, setEvent] = useState<Event | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!readSession(KEYS.admissionToken)) {
      router.replace("/queue");
      return;
    }
    const eventId = readSession(KEYS.eventId) ?? EVENT_ID;
    api<Event>(`/events/${eventId}`)
      .then(setEvent)
      .catch((err) => setError(errorMessage(err)));
  }, [router]);

  if (error) {
    return (
      <section className="tile tile-parchment">
        <div className="container-text">
          <Alert tone="error">{error}</Alert>
        </div>
      </section>
    );
  }

  if (!event) {
    return (
      <section className="tile tile-parchment min-h-[60vh]">
        <div className="container-wide" aria-busy="true">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="mt-4 h-12 w-2/3" />
          <Skeleton className="mt-4 h-4 w-1/2" />
          <Skeleton className="mt-8 h-[320px] w-full rounded-card" />
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-[210px] w-full rounded-card" />
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="tile tile-parchment min-h-[calc(100vh-64px)]">
      <div className="container-wide">
        <StepIndicator current={3} />

        <div className="mt-7 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <SectionHeading
            eyebrow="Sơ đồ sân"
            title="Chọn khu vé"
            copy={`${event.zones.length} khu · ${event.zones
              .reduce((sum, zone) => sum + zone.available, 0)
              .toLocaleString("vi-VN")} chỗ còn lại`}
          />
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-gold/40 bg-white px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#3B4A5A]">
            <span className="h-2 w-2 rounded-full bg-[#2E7D32]" />
            Đang mở bán
          </span>
        </div>

        <div className="mt-8 rounded-card border border-gold/40 bg-tile-1 p-3 sm:p-4">
          <StadiumMap3D event={event} />
        </div>

        <ZoneRibbon className="mt-6" />

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {event.zones.map((zone) => {
            const soldOut = zone.available === 0;
            const accent = zoneAccent(zone.code);
            return (
              <div
                key={zone.id}
                style={{
                  borderTopColor: accent,
                  backgroundColor: withAlpha(accent, "08"),
                }}
                className={`flex min-h-[230px] flex-col justify-between rounded-card border border-hairline border-t-4 p-6 transition-all duration-300 ${
                  soldOut
                    ? "opacity-60"
                    : "hover:-translate-y-1 hover:border-[#C99700]"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <span
                      className="flex h-11 w-11 items-center justify-center rounded-full text-[13px] font-bold"
                      style={{
                        backgroundColor: accent,
                        color: accentInk(accent),
                      }}
                    >
                      {zone.code}
                    </span>
                    <span className="fine-print text-[#5F6B76]">
                      {zone.kind === "seated" ? "Ghế ngồi" : "Vé đứng"}
                    </span>
                  </div>
                  <h2 className="mt-4 text-[22px] font-semibold leading-[1.15] tracking-[-0.02em] text-ink">
                    {zone.name}
                  </h2>
                  <p className="mt-2 text-sm text-ink-soft">
                    còn {zone.available.toLocaleString("vi-VN")} chỗ
                  </p>
                  <p className="mt-4 text-[19px] font-semibold text-ink">
                    {formatMoney(zone.price)}
                  </p>
                </div>

                <div className="mt-6 border-t border-hairline pt-4">
                  {soldOut ? (
                    <span className="text-[15px] font-semibold text-[#5F6B76]">
                      Hết vé
                    </span>
                  ) : (
                    <Link
                      href={`/seats/${zone.id}`}
                      className="focus-ring inline-flex min-h-11 items-center gap-2 rounded-full border border-action/50 px-5 text-[15px] font-semibold text-action transition-colors hover:bg-[#F0F4F8]"
                    >
                      Chọn
                      <ArrowIcon className="h-4 w-4" />
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
