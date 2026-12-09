"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Alert } from "@/components/ui/card";
import { Skeleton, Spinner } from "@/components/ui/loading";
import { ArrowIcon, Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StepIndicator } from "@/components/ui/step-indicator";
import { SeatCanvas } from "@/features/seats/seat-canvas";
import { api } from "@/lib/api/client";
import { ApiError, errorMessage } from "@/lib/api/errors";
import type { Event, Order, SeatMap, SeatTuple, Zone } from "@/lib/api/types";
import { EVENT_ID } from "@/lib/config";
import { formatMoney } from "@/lib/format";
import { KEYS, readSession, writeSession } from "@/lib/session";
import { accentInk, withAlpha, zoneAccent } from "@/lib/zones";

function newIdempotencyKey(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `key-${Date.now()}`;
}

export default function ZoneSeatsPage() {
  const params = useParams<{ zoneId: string }>();
  const router = useRouter();
  const zoneId = Number(params.zoneId);
  const admission = readSession(KEYS.admissionToken);
  const buyer = readSession(KEYS.buyerToken);

  const [zone, setZone] = useState<Zone | null>(null);
  const [seats, setSeats] = useState<SeatTuple[]>([]);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [quantity, setQuantity] = useState(1);
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [rowLabel, setRowLabel] = useState("");
  const [seatNumber, setSeatNumber] = useState("");
  const [isDesktop, setIsDesktop] = useState(false);
  const refreshFailures = useRef(0);

  useEffect(() => {
    const query = window.matchMedia("(min-width: 1024px)");
    const update = () => setIsDesktop(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!admission) {
      router.replace("/queue");
      return;
    }
    if (!buyer) {
      router.replace("/verify");
      return;
    }
    const eventId = readSession(KEYS.eventId) ?? EVENT_ID;
    api<Event>(`/events/${eventId}`)
      .then((event) =>
        setZone(event.zones.find((item) => item.id === zoneId) ?? null),
      )
      .catch((err) => setError(errorMessage(err)));
  }, [admission, buyer, router, zoneId]);

  const refresh = useCallback(async () => {
    if (!admission) return;
    try {
      const map = await api<SeatMap>(`/zones/${zoneId}/seats`, { admission });
      refreshFailures.current = 0;
      setError("");
      setSeats(map.seats);
      setSelected((current) => {
        const available = new Set(
          map.seats.filter((seat) => seat[3] === 1).map((seat) => seat[0]),
        );
        const next = new Set<number>();
        for (const id of current) {
          if (available.has(id)) next.add(id);
        }
        if (next.size !== current.size) {
          setNotice("Một số ghế vừa có người giữ và đã được bỏ khỏi lựa chọn.");
          writeSession(KEYS.idempotencyKey, newIdempotencyKey());
        }
        return next;
      });
    } catch (err) {
      refreshFailures.current += 1;
      if (refreshFailures.current >= 2) {
        setError(errorMessage(err));
      }
    } finally {
      setLoading(false);
    }
  }, [admission, zoneId]);

  useEffect(() => {
    if (!admission) return;
    void refresh();
    const timer = window.setInterval(() => void refresh(), 10_000);
    return () => window.clearInterval(timer);
  }, [admission, refresh]);

  const selectionSignature = useMemo(
    () =>
      JSON.stringify({
        seats: Array.from(selected).sort((a, b) => a - b),
        quantity,
        phone,
      }),
    [selected, quantity, phone],
  );

  const lastSignature = useRef<string | null>(null);
  useEffect(() => {
    if (lastSignature.current !== null) {
      writeSession(KEYS.idempotencyKey, newIdempotencyKey());
    } else if (!readSession(KEYS.idempotencyKey)) {
      writeSession(KEYS.idempotencyKey, newIdempotencyKey());
    }
    lastSignature.current = selectionSignature;
  }, [selectionSignature]);

  const selectedSeats = useMemo(
    () => seats.filter((seat) => selected.has(seat[0])),
    [seats, selected],
  );

  function toggleSeat(seat: SeatTuple) {
    setError("");
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(seat[0])) {
        next.delete(seat[0]);
      } else if (next.size >= 4) {
        setError("Mỗi đơn tối đa 4 ghế.");
      } else {
        next.add(seat[0]);
      }
      return next;
    });
  }

  function selectBestAvailable() {
    setError("");
    const available = seats.filter((seat) => seat[3] === 1);
    if (available.length === 0) {
      setError("Khu này hiện không còn ghế trống.");
      return;
    }

    const rows = new Map<string, SeatTuple[]>();
    for (const seat of available) {
      const row = rows.get(seat[1]) ?? [];
      row.push(seat);
      rows.set(seat[1], row);
    }

    let best: SeatTuple[] = [];
    let bestScore = Number.POSITIVE_INFINITY;
    let rowIndex = 0;
    for (const [, row] of Array.from(rows.entries()).sort(([a], [b]) =>
      a.localeCompare(b),
    )) {
      row.sort((a, b) => a[2] - b[2]);
      let run: SeatTuple[] = [];
      for (const seat of row) {
        const previous = run[run.length - 1];
        if (!previous || seat[2] === previous[2] + 1) {
          run.push(seat);
        } else {
          if (run.length >= 4) {
            const first = run[0];
            const last = run[run.length - 1];
            if (first && last) {
              const middle = (first[2] + last[2]) / 2;
              const score = rowIndex * 10 + Math.abs(middle - 125);
              if (score < bestScore) {
                bestScore = score;
                best = run.slice(0, 4);
              }
            }
          }
          run = [seat];
        }
      }
      if (run.length >= 4) {
        const first = run[0];
        const last = run[run.length - 1];
        if (first && last) {
          const middle = (first[2] + last[2]) / 2;
          const score = rowIndex * 10 + Math.abs(middle - 125);
          if (score < bestScore) {
            bestScore = score;
            best = run.slice(0, 4);
          }
        }
      }
      rowIndex += 1;
    }

    if (best.length === 0) {
      best = available.slice(0, Math.min(4, available.length));
    }
    setSelected(new Set(best.map((seat) => seat[0])));
    setNotice(
      `Đã gợi ý ${best.length} ghế gần nhau: ${best
        .map((seat) => `${seat[1]} · ${seat[2]}`)
        .join(", ")}.`,
    );
  }

  function addManualSeat() {
    setError("");
    const seat = seats.find(
      (item) =>
        item[1].toLowerCase() === rowLabel.trim().toLowerCase() &&
        item[2] === Number(seatNumber),
    );
    if (!seat) {
      setError("Không tìm thấy ghế này trong khu.");
      return;
    }
    if (seat[3] !== 1) {
      setError("Ghế này đã có người giữ.");
      return;
    }
    if (selected.has(seat[0])) {
      setError("Ghế đã được chọn.");
      return;
    }
    if (selected.size >= 4) {
      setError("Mỗi đơn tối đa 4 ghế.");
      return;
    }
    setSelected((current) => new Set(current).add(seat[0]));
  }

  async function submit() {
    if (!admission || !buyer || !zone) return;
    setError("");
    setBusy(true);
    try {
      const key = readSession(KEYS.idempotencyKey) ?? newIdempotencyKey();
      writeSession(KEYS.idempotencyKey, key);
      const body =
        zone.kind === "seated"
          ? {
              zone_id: zoneId,
              phone,
              seat_ids: Array.from(selected).sort((a, b) => a - b),
            }
          : { zone_id: zoneId, phone, quantity };
      const order = await api<Order>("/orders", {
        method: "POST",
        admission,
        token: buyer,
        idempotencyKey: key,
        body: JSON.stringify(body),
      });
      writeSession(KEYS.orderId, order.id);
      router.push(`/checkout/${order.id}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409 && err.code === "SEAT_UNAVAILABLE") {
        const ids = (err.details?.seat_ids as number[] | undefined) ?? [];
        setSelected((current) => {
          const next = new Set(current);
          for (const id of ids) next.delete(id);
          return next;
        });
        setNotice("Ghế bạn chọn vừa có người giữ. Đã bỏ các ghế đó khỏi lựa chọn.");
        writeSession(KEYS.idempotencyKey, newIdempotencyKey());
        await refresh();
      } else if (err instanceof ApiError && err.status === 403 && err.code === "NOT_ADMITTED") {
        router.replace("/queue");
      } else if (err instanceof ApiError && err.status === 401) {
        router.replace("/verify");
      } else {
        setError(errorMessage(err));
      }
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <section className="tile tile-parchment min-h-[60vh]">
        <div className="container-wide" aria-busy="true">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="mt-4 h-12 w-2/3" />
          <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
            <div className="rounded-card border border-hairline bg-white p-4 sm:p-6">
              <div className="flex items-center gap-3">
                <Spinner />
                <Skeleton className="h-4 w-40" />
              </div>
              <Skeleton className="mt-5 h-[420px] w-full" />
            </div>
            <div className="rounded-card border border-hairline bg-white p-6">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="mt-4 h-8 w-2/3" />
              <Skeleton className="mt-6 h-24 w-full" />
              <Skeleton className="mt-4 h-11 w-full rounded-full" />
            </div>
          </div>
        </div>
      </section>
    );
  }
  if (!zone) {
    return (
      <section className="tile tile-parchment">
        <div className="container-text">
          <Alert tone="error">Không tìm thấy khu vé.</Alert>
        </div>
      </section>
    );
  }

  const count = zone.kind === "seated" ? selected.size : quantity;
  const total = zone.price * count;
  const canSubmit = phone.length === 10 && count > 0;

  const accent = zoneAccent(zone.code);

  return (
    <section className="tile tile-parchment pb-48 lg:pb-20">
      <div className="container-wide">
        <StepIndicator current={4} />

        <div className="mt-7 flex flex-col gap-4 border-b border-hairline pb-7 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <span
                className="flex h-11 w-11 items-center justify-center rounded-full text-[13px] font-bold"
                style={{ backgroundColor: accent, color: accentInk(accent) }}
              >
                {zone.code}
              </span>
              <h1 className="display-lg">{zone.name}</h1>
            </div>
            <p className="mt-3 text-[17px] text-ink-soft">
              {zone.kind === "seated"
                ? "Chọn tối đa 4 ghế trên sơ đồ."
                : "Chọn số lượng vé đứng."}{" "}
              ·{" "}
              <span className="whitespace-nowrap font-semibold text-ink">
                {formatMoney(zone.price)}/vé
              </span>
            </p>
          </div>
          <p className="rounded-full border border-gold/40 bg-white px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#3B4A5A]">
            Mỗi email tối đa 4 vé
          </p>
        </div>

        {(notice || error) && (
          <div className="mt-5 space-y-3">
            {notice && <Alert tone="info">{notice}</Alert>}
            {error && <Alert tone="error">{error}</Alert>}
          </div>
        )}

        <div className="mt-7 grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="min-w-0 space-y-6">
            {zone.kind === "seated" ? (
              <>
                <div className="min-w-0 overflow-hidden rounded-card border border-[#C99700]/35 bg-white p-4 sm:p-6">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-sm text-ink-soft">
                      Không biết chọn ghế nào? Để hệ thống gợi ý 4 ghế gần nhau.
                    </p>
                    <Button
                      variant="secondary"
                      type="button"
                      className="min-h-10 px-4 text-sm"
                      onClick={selectBestAvailable}
                    >
                      Chọn ghế tốt nhất
                    </Button>
                  </div>
                  <SeatCanvas
                    seats={seats}
                    selected={selected}
                    onToggle={toggleSeat}
                  />
                </div>

                <div className="rounded-card border border-hairline border-t-4 bg-white p-6" style={{ borderTopColor: accent }}>
                  <h2 className="text-[17px] font-semibold">
                    Không dùng được sơ đồ?
                  </h2>
                  <p className="fine-print mt-1 text-[#5F6B76]">
                    Nhập hàng và số ghế để thêm vào lựa chọn.
                  </p>
                  <div className="mt-4 flex flex-wrap items-end gap-3">
                    <div className="w-24">
                      <label
                        className="mb-2 block text-xs font-semibold text-[#5F6B76]"
                        htmlFor="row"
                      >
                        Hàng
                      </label>
                      <Input
                        id="row"
                        placeholder="R01"
                        value={rowLabel}
                        onChange={(event) => setRowLabel(event.target.value)}
                      />
                    </div>
                    <div className="w-24">
                      <label
                        className="mb-2 block text-xs font-semibold text-[#5F6B76]"
                        htmlFor="seat"
                      >
                        Số ghế
                      </label>
                      <Input
                        id="seat"
                        inputMode="numeric"
                        placeholder="1"
                        value={seatNumber}
                        onChange={(event) =>
                          setSeatNumber(event.target.value.replace(/\D/g, ""))
                        }
                      />
                    </div>
                    <Button variant="secondary" onClick={addManualSeat} type="button">
                      Thêm ghế
                    </Button>
                  </div>
                </div>
              </>
            ) : (
              <div className="rounded-card border border-hairline border-t-4 bg-white p-6 sm:p-8" style={{ borderTopColor: accent }}>
                <h2 className="text-[21px] font-semibold">Số lượng vé</h2>
                <p className="mt-2 text-[17px] text-ink-soft">
                  Hệ thống tự cấp chỗ trống trong khu khi giữ vé.
                </p>
                <div className="mt-6 max-w-[240px]">
                  <label
                    className="mb-2 block text-sm font-semibold"
                    htmlFor="quantity"
                  >
                    Số lượng vé (1–4)
                  </label>
                  <Input
                    id="quantity"
                    type="number"
                    min={1}
                    max={4}
                    value={quantity}
                    onChange={(event) =>
                      setQuantity(
                        Math.min(4, Math.max(1, Number(event.target.value) || 1)),
                      )
                    }
                  />
                </div>
                <p className="fine-print mt-4 text-[#5F6B76]">
                  Vé đứng không có số ghế cố định; mỗi vé vẫn là một chỗ riêng.
                </p>
              </div>
            )}
          </div>

          <aside className="lg:sticky lg:top-24 lg:h-fit">
            <div className="overflow-hidden rounded-card border border-[#C99700]/35 bg-white">
              <div className="flex items-center justify-between gap-3 bg-tile-1 px-6 py-4 text-cream">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gold">
                  Đơn của bạn
                </p>
                <span className="rounded-full border border-gold/40 px-3 py-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-cream/75">
                  {zone.kind === "seated" ? "Ghế ngồi" : "Vé đứng"}
                </span>
              </div>
              <div className="p-6">
                {zone.kind === "seated" ? (
                  <div>
                    <p className="text-[17px] font-semibold">
                      Đã chọn {selectedSeats.length}/4 ghế
                    </p>
                    {selectedSeats.length === 0 ? (
                      <p className="mt-2 text-sm text-[#5F6B76]">
                        Chưa chọn ghế.
                      </p>
                    ) : (
                      <ul className="mt-3 flex flex-wrap gap-2 text-sm">
                        {selectedSeats.map((seat) => (
                          <li
                            key={seat[0]}
                            className="rounded-full border bg-cream px-3 py-1 text-ink"
                            style={{
                              borderColor: withAlpha(accent, "66"),
                            }}
                          >
                            {seat[1]} · {seat[2]}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ) : (
                  <p className="text-[17px] font-semibold">
                    {quantity} vé đứng
                  </p>
                )}

                <div className="mt-6 flex items-end justify-between border-t border-hairline pt-5">
                  <span className="text-sm text-[#5F6B76]">Tổng cộng</span>
                  <span className="text-[24px] font-semibold text-ink">
                    {formatMoney(total)}
                  </span>
                </div>

                {isDesktop && (
                  <>
                    <div className="mt-6 border-t border-hairline pt-5">
                      <label
                        className="mb-2 block text-sm font-semibold"
                        htmlFor="phone"
                      >
                        Số điện thoại
                      </label>
                      <Input
                        id="phone"
                        inputMode="tel"
                        placeholder="0912345678"
                        value={phone}
                        onChange={(event) =>
                          setPhone(
                            event.target.value.replace(/\D/g, "").slice(0, 10),
                          )
                        }
                      />
                    </div>
                    <Button
                      className="mt-5 w-full"
                      disabled={busy || !canSubmit}
                      onClick={submit}
                    >
                      {busy ? "Đang giữ chỗ…" : "Giữ chỗ"}
                      {!busy && <ArrowIcon />}
                    </Button>
                  </>
                )}

                <p className="fine-print mt-5 text-[#5F6B76]">
                  Giữ chỗ 10 phút. Hết hạn, ghế được trả lại tự động.
                </p>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {!isDesktop && (
      <div className="frosted fixed inset-x-0 bottom-0 z-30 border-t border-gold/40 px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+12px)]">
        <div className="mx-auto max-w-text">
          <div className="flex items-center justify-between gap-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5F6B76]">
              {zone.kind === "seated"
                ? `Đã chọn ${selected.size}/4 ghế`
                : `${quantity} vé đứng`}
            </p>
            <p className="text-[18px] font-semibold text-ink">{formatMoney(total)}</p>
          </div>
          <div className="mt-2 flex items-end gap-2">
            <div className="min-w-0 flex-1">
              <label
                className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5F6B76]"
                htmlFor="phone"
              >
                Số điện thoại
              </label>
              <Input
                id="phone"
                inputMode="tel"
                placeholder="0912345678"
                className="min-h-10 py-2"
                value={phone}
                onChange={(event) =>
                  setPhone(event.target.value.replace(/\D/g, "").slice(0, 10))
                }
              />
            </div>
            <Button
              className="min-w-[132px] shrink-0"
              disabled={busy || !canSubmit}
              onClick={submit}
            >
              {busy ? "Đang giữ…" : "Giữ chỗ"}
            </Button>
          </div>
        </div>
      </div>
      )}
    </section>
  );
}
