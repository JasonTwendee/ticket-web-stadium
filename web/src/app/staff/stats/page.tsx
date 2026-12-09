"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/loading";
import { listAdminEvents } from "@/features/event/api";
import { api } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import type { AdminEvent } from "@/lib/api/types";
import { formatMoney } from "@/lib/format";
import { EVENT_ID } from "@/lib/config";
import { KEYS, readSession } from "@/lib/session";

type Stats = {
  event_id: string;
  event_name: string;
  revenue: number;
  needs_refund_orders: number;
  duplicate_scans: number;
  zones: Array<{
    code: string;
    sold: number;
    held: number;
    available: number;
    checked_in: number;
  }>;
};

export default function StaffStatsPage() {
  const router = useRouter();
  const token = readSession(KEYS.staffToken);
  const role = readSession(KEYS.staffRole);
  const [mounted, setMounted] = useState(false);
  const [events, setEvents] = useState<AdminEvent[] | null>(null);
  const [selected, setSelected] = useState("");
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState("");
  const failures = useRef(0);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!token) {
      router.replace("/staff/login");
      return;
    }
    if (role !== "admin") return;

    let stopped = false;
    listAdminEvents(token)
      .then((rows) => {
        if (stopped) return;
        setEvents(rows);
        const requested = new URLSearchParams(window.location.search).get("event");
        const match = rows.find((event) => event.id === requested);
        const flagship = rows.find(
          (event) => event.id === EVENT_ID && event.status === "published",
        );
        const firstPublished = rows.find((event) => event.status === "published");
        setSelected(
          match?.id ?? flagship?.id ?? firstPublished?.id ?? rows[0]?.id ?? "",
        );
      })
      .catch((err) => {
        if (!stopped) setError(errorMessage(err));
      });

    return () => {
      stopped = true;
    };
  }, [role, router, token]);

  useEffect(() => {
    if (!token || role !== "admin" || !selected) return;
    let stopped = false;
    let timer: number | undefined;

    const load = async () => {
      try {
        const result = await api<Stats>(
          `/admin/stats?event_id=${encodeURIComponent(selected)}`,
          { token },
        );
        if (!stopped) {
          failures.current = 0;
          setStats(result);
          setError("");
        }
      } catch (err) {
        failures.current += 1;
        if (!stopped && failures.current >= 2) setError(errorMessage(err));
      }
      if (!stopped) timer = window.setTimeout(load, 5000);
    };

    void load();
    return () => {
      stopped = true;
      if (timer) window.clearTimeout(timer);
    };
  }, [role, selected, token]);

  if (!mounted) {
    return (
      <section className="tile tile-parchment min-h-[60vh]">
        <div className="container-wide" aria-busy="true">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="mt-4 h-12 w-1/2" />
          <Skeleton className="mt-8 h-[140px] w-full rounded-card" />
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-28 w-full rounded-card" />
            ))}
          </div>
          <Skeleton className="mt-8 h-64 w-full rounded-card" />
        </div>
      </section>
    );
  }

  if (role !== "admin") {
    return (
      <section className="tile tile-parchment">
        <div className="container-text">
          <Alert tone="error">
            Trang này chỉ dành cho tài khoản quản trị. Tài khoản cổng chỉ được
            soát vé.
          </Alert>
        </div>
      </section>
    );
  }

  if (error && !stats) {
    return (
      <section className="tile tile-parchment">
        <div className="container-text">
          <Alert tone="error">{error}</Alert>
        </div>
      </section>
    );
  }

  const totals = stats
    ? stats.zones.reduce(
        (acc, zone) => ({
          sold: acc.sold + zone.sold,
          held: acc.held + zone.held,
          available: acc.available + zone.available,
          checked_in: acc.checked_in + zone.checked_in,
        }),
        { sold: 0, held: 0, available: 0, checked_in: 0 },
      )
    : null;

  return (
    <>
      <section className="tile bg-[#0B1B2B] text-[#FBF7EF]">
        <div className="container-text">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="eyebrow text-[#D4AF37]">Vận hành</p>
            <Link
              href="/staff/events"
              className="focus-ring inline-flex min-h-9 items-center rounded-full border border-[#C99700]/50 px-4 text-xs font-semibold text-[#E8C86A] transition-colors hover:bg-white/10"
            >
              Quản lý sự kiện
            </Link>
          </div>
          <h1 className="display-lg mt-3 text-white">Doanh số</h1>
          <div className="mt-2 h-4 max-w-[320px]">
            {stats ? (
              <p className="text-sm text-[#D8C3A5]">{stats.event_name}</p>
            ) : (
              <Skeleton className="h-4 w-48 bg-white/10" />
            )}
          </div>

          {events && events.length > 0 && (
            <div className="mt-5 max-w-[420px]">
              <label
                className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#D4AF37]"
                htmlFor="event-select"
              >
                Chọn sự kiện
              </label>
              <select
                id="event-select"
                className="min-h-11 w-full rounded-utility border border-[#C99700]/50 bg-[#0B1B2B] px-3 text-sm text-[#FBF7EF]"
                value={selected}
                onChange={(event) => setSelected(event.target.value)}
              >
                {events.map((event) => (
                  <option key={event.id} value={event.id}>
                    {event.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="mt-8 flex flex-col gap-2 border-t border-[#C99700]/40 pt-8 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#D4AF37]">
                Doanh thu
              </p>
              <p className="mt-2 font-display text-[clamp(2.8rem,7vw,4.5rem)] font-semibold leading-none tracking-[-0.04em] text-gold tabular-nums">
                {stats ? formatMoney(stats.revenue) : "—"}
              </p>
            </div>
            <p className="text-sm text-[#D8C3A5]">
              Cập nhật mỗi 5 giây · đơn đã thanh toán
            </p>
          </div>
        </div>
      </section>

      <section className="tile tile-parchment">
        <div className="container-wide">
          {!stats || !totals ? (
            <div className="space-y-6" aria-busy="true">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                {Array.from({ length: 5 }).map((_, index) => (
                  <Skeleton key={index} className="h-28 w-full rounded-card" />
                ))}
              </div>
              <Skeleton className="h-64 w-full rounded-card" />
            </div>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                <Metric label="Vé đã bán" value={totals.sold} />
                <Metric label="Đang giữ" value={totals.held} />
                <Metric label="Còn lại" value={totals.available} />
                <Metric label="Đã check-in" value={totals.checked_in} />
                <Metric label="Quét trùng" value={stats.duplicate_scans} />
              </div>

              {stats.duplicate_scans > 0 && (
                <div className="mt-6">
                  <Alert tone="error">
                    Có {stats.duplicate_scans} lượt quét trùng. Có dấu hiệu vé bị
                    chia sẻ hoặc bán lại; cần kiểm tra camera/cổng liên quan.
                  </Alert>
                </div>
              )}

              {stats.needs_refund_orders > 0 && (
                <div className="mt-6">
                  <Alert tone="error">
                    Có {stats.needs_refund_orders} đơn cần hoàn tiền. Vui lòng
                    kiểm tra với bộ phận thanh toán.
                  </Alert>
                </div>
              )}

              {error && (
                <div className="mt-6">
                  <Alert tone="error">{error}</Alert>
                </div>
              )}

              <div className="mt-8 overflow-x-auto rounded-card border border-hairline bg-white">
                <table className="w-full min-w-[620px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-hairline text-xs uppercase tracking-[0.12em] text-[#5f6b76]">
                      <th className="px-6 py-4 font-semibold">Khu</th>
                      <th className="px-6 py-4 text-right font-semibold">
                        Đã bán
                      </th>
                      <th className="px-6 py-4 text-right font-semibold">
                        Đang giữ
                      </th>
                      <th className="px-6 py-4 text-right font-semibold">
                        Còn lại
                      </th>
                      <th className="px-6 py-4 text-right font-semibold">
                        Check-in
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.zones.map((zone) => (
                      <tr
                        key={zone.code}
                        className="border-b border-hairline last:border-0"
                      >
                        <td className="px-6 py-4 font-semibold">{zone.code}</td>
                        <td className="px-6 py-4 text-right tabular-nums">
                          {zone.sold.toLocaleString("vi-VN")}
                        </td>
                        <td className="px-6 py-4 text-right tabular-nums">
                          {zone.held.toLocaleString("vi-VN")}
                        </td>
                        <td className="px-6 py-4 text-right tabular-nums">
                          {zone.available.toLocaleString("vi-VN")}
                        </td>
                        <td className="px-6 py-4 text-right tabular-nums">
                          {zone.checked_in.toLocaleString("vi-VN")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <p className="fine-print mt-4 text-[#5f6b76]">
                Số liệu cập nhật trực tiếp từ hệ thống.
              </p>
            </>
          )}
        </div>
      </section>
    </>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-card border border-hairline bg-white p-6">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#5f6b76]">
        {label}
      </p>
      <p className="mt-3 text-[28px] font-semibold leading-none tracking-[-0.02em] tabular-nums">
        {value.toLocaleString("vi-VN")}
      </p>
    </div>
  );
}
