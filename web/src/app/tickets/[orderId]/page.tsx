"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { Alert } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/loading";
import { BrandMark } from "@/components/layout/brand";
import { api } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import type { Ticket } from "@/lib/api/types";
import { formatDateTime } from "@/lib/format";
import { KEYS, readSession, removeSession, writeSession } from "@/lib/session";

function statusLabel(status: string) {
  if (status === "used") return "Đã soát";
  if (status === "revoked") return "Đã thu hồi";
  return "Hợp lệ";
}

function statusTone(status: string) {
  if (status === "used") return "border-[#D8C3A5] bg-[#F3E7D3] text-[#3B4A5A]";
  if (status === "revoked") return "border-[#F5C2C0] bg-[#FFF1F2] text-[#8B1A12]";
  return "border-[#B7E4C7] bg-[#F3FAF5] text-[#1D5B34]";
}

export default function TicketsPage() {
  const params = useParams<{ orderId: string }>();
  const router = useRouter();
  const orderId = params.orderId;
  const [tickets, setTickets] = useState<Ticket[] | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [resending, setResending] = useState(false);

  const [token] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    const hash = window.location.hash;
    if (hash.startsWith("#t=")) {
      const view = hash.slice(3);
      writeSession(KEYS.viewToken, view);
      writeSession(KEYS.viewTokenOrderId, orderId);
      window.history.replaceState(null, "", window.location.pathname);
      return view;
    }
    const storedView = readSession(KEYS.viewToken);
    const storedOrder = readSession(KEYS.viewTokenOrderId);
    return (
      (storedView && storedOrder === orderId ? storedView : null) ??
      readSession(KEYS.buyerToken)
    );
  });

  useEffect(() => {
    if (!token) {
      router.replace("/verify");
      return;
    }
    api<Ticket[]>(`/orders/${orderId}/tickets`, { token })
      .then(setTickets)
      .catch((err) => setError(errorMessage(err)));
  }, [orderId, router, token]);

  async function resend() {
    if (!token) return;
    setResending(true);
    setError("");
    setNotice("");
    try {
      await api(`/orders/${orderId}/resend`, { method: "POST", token });
      setNotice("Đã gửi lại email vé. Vui lòng kiểm tra hộp thư.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setResending(false);
    }
  }

  if (error) {
    return (
      <section className="tile tile-royal min-h-[50vh]">
        <div className="container-text space-y-4">
          <Alert tone="error">{error}</Alert>
          <button
            type="button"
            className="focus-ring rounded text-gold underline-offset-4 hover:underline"
            onClick={() => {
              removeSession(KEYS.viewToken);
              router.push("/");
            }}
          >
            Về trang chủ
          </button>
        </div>
      </section>
    );
  }

  if (!tickets) {
    return (
      <section className="tile tile-royal min-h-[60vh]">
        <div className="container-wide" aria-busy="true">
          <Skeleton className="h-3 w-24 bg-white/10" />
          <Skeleton className="mt-4 h-14 w-1/2 bg-white/10" />
          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {Array.from({ length: 2 }).map((_, index) => (
              <Skeleton key={index} className="h-80 w-full rounded-card bg-white/10" />
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="relative isolate tile tile-royal overflow-hidden">
      <span
        aria-hidden="true"
        className="watermark absolute -right-10 top-16 hidden text-[160px] xl:block"
      >
        Mỹ Đình
      </span>

      <div className="relative container-wide">
        <p className="eyebrow text-gold">Vé điện tử</p>
        <h1 className="hero-display mt-4 text-white">Vé của bạn</h1>
        <p className="mt-5 max-w-[660px] text-[17px] leading-[1.6] tracking-[-0.374px] text-cream/70">
          Mỗi vé chỉ được chấp nhận một lần tại cổng. Không chia sẻ mã QR.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            className="focus-ring inline-flex min-h-11 items-center gap-2 rounded-full border border-gold/60 px-5 text-sm font-semibold text-gold transition-colors hover:bg-gold/10 disabled:opacity-50"
            disabled={resending}
            onClick={() => void resend()}
          >
            {resending ? "Đang gửi…" : "Gửi lại email vé"}
          </button>
          {notice && (
            <span className="text-sm text-cream/60" aria-live="polite">
              {notice}
            </span>
          )}
        </div>

        {tickets.length === 0 && (
          <div className="mt-8 max-w-[560px]">
            <Alert tone="info">Đơn chưa có vé.</Alert>
          </div>
        )}

        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {tickets.map((ticket) => {
            const revealAt = ticket.qr_reveal_at;
            const revealed =
              Boolean(ticket.qr) &&
              Boolean(revealAt) &&
              new Date(revealAt as string) <= new Date();
            return (
              <article
                key={ticket.id}
                className={`product-shadow relative flex overflow-hidden rounded-card border border-[#C99700]/40 bg-pearl text-ink ${
                  ticket.status === "used" ? "opacity-65" : ""
                }`}
              >
                <div className="absolute inset-x-0 top-0 h-1 bg-gold" />
                <div className="flex w-[76px] shrink-0 flex-col items-center justify-between border-r border-dashed border-gold/30 bg-tile-1 px-2 py-5 text-cream">
                  <span className="rotate-180 text-[9px] font-semibold uppercase tracking-[0.22em] text-gold/70 [writing-mode:vertical-rl]">
                    Vé vào cổng
                  </span>
                  <BrandMark className="h-7 w-7 text-gold" />
                  <span className="h-7 w-7 rounded-full border border-gold/30" />
                </div>

                <div className="min-w-0 flex-1 p-5 sm:p-6">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="eyebrow text-action">Vé điện tử</p>
                      <h2 className="mt-3 text-[22px] font-semibold leading-[1.15]">
                        {ticket.zone_name}
                      </h2>
                      <p className="mt-1 text-sm text-ink-soft">
                        {ticket.row_label} · ghế {ticket.seat_number}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] ${statusTone(
                        ticket.status,
                      )}`}
                    >
                      {statusLabel(ticket.status)}
                    </span>
                  </div>

                  <div className="mt-5 border-t border-dashed border-hairline pt-5">
                    {revealed && ticket.qr ? (
                      <div className="flex justify-center rounded-utility border border-gold/40 bg-white p-3">
                        <QRCodeSVG value={ticket.qr} size={200} level="M" />
                      </div>
                    ) : (
                      <div className="rounded-utility border border-gold/30 bg-cream p-4 text-sm text-ink-soft">
                        QR mở từ{" "}
                        {revealAt
                          ? formatDateTime(revealAt)
                          : "sau khi BTC công bố"}
                        .
                      </div>
                    )}
                  </div>

                  <p className="fine-print mt-4 break-all text-[#5F6B76]">
                    Mã vé: {ticket.id}
                  </p>
                </div>
              </article>
            );
          })}
        </div>

        <p className="fine-print mt-10 max-w-[640px] text-cream/60">
          Trước giờ mở QR, vé chỉ hiển thị thông tin chỗ. Liên kết trong email
          không chứa ảnh QR.
        </p>
      </div>
    </section>
  );
}
