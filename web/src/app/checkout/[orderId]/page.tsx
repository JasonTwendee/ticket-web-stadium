"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { useParams, useRouter } from "next/navigation";
import { Alert, SectionHeading } from "@/components/ui/card";
import { ArrowIcon, Button } from "@/components/ui/button";
import { StepIndicator } from "@/components/ui/step-indicator";
import { Countdown } from "@/features/event/countdown";
import { Skeleton, Spinner } from "@/components/ui/loading";
import { api } from "@/lib/api/client";
import { ApiError, errorMessage } from "@/lib/api/errors";
import type { Order } from "@/lib/api/types";
import { formatMoney, secondsUntil } from "@/lib/format";
import { KEYS, readSession, writeSession } from "@/lib/session";

export default function CheckoutPage() {
  const params = useParams<{ orderId: string }>();
  const router = useRouter();
  const orderId = params.orderId;
  const buyer = readSession(KEYS.buyerToken);
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [expired, setExpired] = useState(false);
  const [paymentUrl, setPaymentUrl] = useState<string | null>(null);
  const failures = useRef(0);

  useEffect(() => {
    if (!buyer) {
      router.replace("/verify");
      return;
    }
    let stopped = false;
    let timer: number | undefined;

    const load = async () => {
      try {
        const result = await api<Order>(`/orders/${orderId}`, { token: buyer });
        if (stopped) return;
        failures.current = 0;
        setError("");
        setOrder(result);
        setExpired(
          secondsUntil(
            result.expires_at,
            new Date(result.server_time).getTime(),
          ) <= 0,
        );
        if (result.status === "pending") {
          timer = window.setTimeout(load, 2000);
        }
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          router.replace("/verify");
          return;
        }
        failures.current += 1;
        if (failures.current >= 2) {
          setError(errorMessage(err));
        }
        timer = window.setTimeout(load, 2500);
      }
    };

    void load();
    return () => {
      stopped = true;
      if (timer) window.clearTimeout(timer);
    };
  }, [buyer, orderId, router]);

  useEffect(() => {
    if (!buyer || !order || order.status !== "pending" || expired || paymentUrl) {
      return;
    }
    let cancelled = false;
    api<{ redirect_url: string }>(`/orders/${order.id}/pay`, {
      method: "POST",
      token: buyer,
    })
      .then((result) => {
        if (!cancelled) {
          setPaymentUrl(new URL(result.redirect_url, window.location.origin).toString());
        }
      })
      .catch(() => {
        // The manual button still gives the user a retry path.
      });
    return () => {
      cancelled = true;
    };
  }, [buyer, expired, order, paymentUrl]);

  async function pay() {
    if (!buyer || !order) return;
    setBusy(true);
    setError("");
    try {
      let target = paymentUrl;
      if (!target) {
        const result = await api<{ redirect_url: string }>(
          `/orders/${order.id}/pay`,
          { method: "POST", token: buyer },
        );
        target = new URL(result.redirect_url, window.location.origin).toString();
        setPaymentUrl(target);
      }
      writeSession(KEYS.orderId, order.id);
      window.location.href = target;
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setExpired(true);
        setError("Đơn không còn hiệu lực hoặc đã hết thời gian giữ chỗ.");
      } else {
        setError(errorMessage(err));
      }
      setBusy(false);
    }
  }

  async function cancel() {
    if (!buyer || !order) return;
    if (!window.confirm("Hủy đơn và trả ghế ngay?")) return;
    setBusy(true);
    setError("");
    try {
      await api(`/orders/${order.id}/cancel`, { method: "POST", token: buyer });
      router.push("/seats");
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  if (!order) {
    return (
      <section className="tile tile-parchment min-h-[60vh]">
        <div className="container-text" aria-busy="true">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="mt-4 h-12 w-2/3" />
          <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
            <div className="rounded-card border border-hairline bg-white p-6">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="mt-4 h-8 w-1/2" />
              <Skeleton className="mt-8 h-20 w-full" />
              <Skeleton className="mt-3 h-20 w-full" />
            </div>
            <div className="rounded-card border border-hairline bg-white p-6">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="mt-4 h-44 w-full" />
              <Skeleton className="mt-4 h-11 w-full rounded-full" />
            </div>
          </div>
          {error && (
            <div className="mt-6 max-w-[560px] space-y-3">
              <Alert tone="error">{error}</Alert>
              <Button variant="secondary" onClick={() => window.location.reload()}>
                Thử tải lại
              </Button>
            </div>
          )}
        </div>
      </section>
    );
  }

  const isPending = order.status === "pending";
  const canPay = isPending && !expired && !busy;

  return (
    <section className="tile tile-parchment min-h-[calc(100vh-64px)]">
      <div className="container-text">
        <StepIndicator current={5} />
        <div className="mt-7">
          <SectionHeading
            eyebrow="Bước cuối"
            title="Thanh toán"
            copy="Kiểm tra ghế và hoàn tất trong thời gian giữ chỗ."
          />
        </div>

        <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="overflow-hidden rounded-card border border-[#C99700]/35 bg-white">
            <div className="flex flex-col gap-3 border-b border-hairline bg-cream px-6 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8A6500]">
                  Trạng thái
                </p>
                <p className="mt-1 text-[21px] font-semibold">
                  {order.status === "pending"
                    ? "Đang giữ chỗ"
                    : order.status === "paid"
                      ? "Đã thanh toán"
                      : order.status}
                </p>
              </div>
              <div className="sm:text-right">
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8A6500]">
                  Thời gian còn lại
                </p>
                <p className="mt-1 text-[21px] font-semibold">
                  {expired || !isPending ? (
                    <span className="text-[#8B1A12]">
                      {isPending ? "Đã hết" : "—"}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-2 rounded-full border border-gold/50 bg-white px-3 py-1 text-gold-deep">
                      <Countdown
                        target={order.expires_at}
                        serverTime={order.server_time}
                        expiredLabel="Hết thời gian giữ chỗ"
                      />
                    </span>
                  )}
                </p>
              </div>
            </div>

            <div className="p-6 sm:p-8">
              <ul className="divide-y divide-hairline">
                {order.items.map((item) => (
                  <li
                    key={item.inventory_id}
                    className="flex items-center justify-between gap-4 py-4 text-[17px]"
                  >
                    <span>
                      <span className="text-[#5F6B76]">Ghế </span>
                      <span className="font-semibold">
                        {item.row_label} · {item.seat_number}
                      </span>
                    </span>
                    <span className="font-semibold">
                      {formatMoney(item.price ?? 0)}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-2 flex items-center justify-between rounded-card bg-tile-1 px-5 py-4 text-cream">
                <span className="text-sm uppercase tracking-[0.14em] text-cream/70">
                  Tổng cộng
                </span>
                <span className="text-[28px] font-semibold text-gold">
                  {formatMoney(order.total)}
                </span>
              </div>

              <div className="mt-5 rounded-card border border-gold/30 bg-cream p-4 text-xs leading-[1.65] text-[#3B4A5A]">
                <strong className="text-ink">Lưu ý:</strong> mỗi email tối đa 4
                vé. Vé không chuyển nhượng và mỗi mã QR chỉ được quét một lần
                tại cổng.
              </div>
            </div>
          </div>

          <aside className="space-y-4 lg:sticky lg:top-24 lg:h-fit">
            <div className="overflow-hidden rounded-card border border-[#C99700]/35 bg-white">
              <div className="bg-tile-1 px-6 py-4 text-cream">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gold">
                  Thanh toán an toàn
                </p>
                <p className="mt-1 text-xs leading-[1.5] text-cream/60">
                  Giao dịch được bảo vệ · Vé QR gửi qua email
                </p>
              </div>

              <div className="p-6">
                <p className="text-[16px] leading-[1.6] text-ink-soft">
                  Kiểm tra kỹ thông tin đơn vé trước khi xác nhận. Sau khi thanh
                  toán, vé điện tử sẽ được gửi về email của bạn.
                </p>

                {isPending && !expired && (
                  <div className="mt-5 rounded-card border border-gold/40 bg-cream p-4 text-center">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8A6500]">
                      Quét mã để thanh toán
                    </p>
                    {paymentUrl ? (
                      <div className="mt-3 inline-flex rounded-utility border border-hairline bg-white p-3">
                        <QRCodeSVG value={paymentUrl} size={176} level="M" />
                      </div>
                    ) : (
                      <div className="mt-3 flex h-[176px] items-center justify-center rounded-utility border border-hairline bg-white">
                        <Spinner />
                        <span className="sr-only">Đang tạo mã thanh toán</span>
                      </div>
                    )}
                    <p className="fine-print mt-3 text-[#5F6B76]">
                      Mở camera trên điện thoại và quét mã để mở cổng thanh
                      toán.
                    </p>
                    <p className="fine-print mt-1 text-[#5F6B76]">
                      Mã đơn: {order.id.slice(0, 8).toUpperCase()}
                    </p>
                  </div>
                )}

                <Button
                  className="mt-6 w-full"
                  disabled={!canPay}
                  onClick={pay}
                >
                  {busy ? "Đang chuyển…" : "Thanh toán"}
                  {!busy && <ArrowIcon />}
                </Button>
                <button
                  type="button"
                  className="focus-ring mt-3 w-full rounded py-2 text-center text-sm text-[#5F6B76] underline-offset-4 hover:underline disabled:opacity-50"
                  disabled={!isPending || busy}
                  onClick={cancel}
                >
                  Hủy đơn
                </button>

                {order.status === "paid" && (
                  <Link
                    href={`/tickets/${order.id}`}
                    className="focus-ring active-scale mt-4 flex min-h-11 items-center justify-center gap-2 rounded-full border border-[#E8C86A] bg-gold px-6 text-[16px] font-semibold text-[#0B1B2B] transition-colors hover:bg-[#C9A227]"
                  >
                    Xem vé và mã QR
                    <ArrowIcon />
                  </Link>
                )}
              </div>
            </div>

            {expired && isPending && (
              <Alert tone="error">
                Hết thời gian giữ chỗ. Vui lòng chọn lại ghế.
              </Alert>
            )}
            {order.status === "paid" && (
              <Alert tone="success">
                Thanh toán thành công. Vé kèm mã QR đã được gửi tới email của
                bạn.
              </Alert>
            )}
            {order.status === "needs_refund" && (
              <Alert tone="error">
                Đã nhận tiền nhưng không cấp được vé. Vui lòng liên hệ BTC để
                hoàn tiền.
              </Alert>
            )}
            {error && <Alert tone="error">{error}</Alert>}
          </aside>
        </div>
      </div>
    </section>
  );
}
