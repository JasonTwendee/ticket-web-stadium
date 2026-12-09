"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { Alert } from "@/components/ui/card";
import { Skeleton, Spinner } from "@/components/ui/loading";
import { ArrowIcon, Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api/client";
import { ApiError, errorMessage } from "@/lib/api/errors";
import type { CustomerOrder } from "@/lib/api/types";
import { formatDateTime, formatMoney } from "@/lib/format";
import { KEYS, readSession, removeSession, writeSession } from "@/lib/session";

const STATUS_LABEL: Record<string, string> = {
  pending: "Đang giữ chỗ",
  paid: "Đã thanh toán",
  needs_refund: "Cần hoàn tiền",
};

function statusTone(status: string) {
  if (status === "pending") return "border-gold/50 bg-gold/10 text-[#8A6500]";
  if (status === "needs_refund")
    return "border-[#F5C2C0] bg-[#FFF1F2] text-[#8B1A12]";
  return "border-[#B7E4C7] bg-[#F3FAF5] text-[#1D5B34]";
}

export default function MyTicketsPage() {
  const [mounted, setMounted] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [orders, setOrders] = useState<CustomerOrder[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [resendIn, setResendIn] = useState(0);
  const [resendingId, setResendingId] = useState<string | null>(null);

  const loadOrders = useCallback(async (authToken: string) => {
    setBusy(true);
    setError("");
    try {
      const result = await api<CustomerOrder[]>("/customer/orders", {
        token: authToken,
      });
      setOrders(result);
      setError("");
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        removeSession(KEYS.customerToken);
        setToken(null);
        setOrders(null);
        setError("Phiên đã hết hạn. Vui lòng xác thực lại email.");
      } else {
        setError(errorMessage(err));
      }
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    setMounted(true);
    const saved = readSession(KEYS.customerToken);
    setToken(saved);
    setEmail(readSession(KEYS.customerEmail) ?? "");
    if (saved) void loadOrders(saved);
  }, [loadOrders]);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = window.setInterval(() => {
      setResendIn((value) => Math.max(0, value - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendIn]);

  async function requestOtp() {
    setBusy(true);
    setError("");
    setInfo("");
    try {
      await api("/customer/otp", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      setStep("code");
      setInfo("Đã gửi mã 6 số tới email của bạn.");
      setResendIn(60);
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) {
        setError("Bạn thao tác quá nhanh. Vui lòng chờ rồi thử lại.");
      } else {
        setError(errorMessage(err));
      }
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    setBusy(true);
    setError("");
    try {
      const result = await api<{ token: string }>("/customer/verify", {
        method: "POST",
        body: JSON.stringify({ email, code }),
      });
      writeSession(KEYS.customerToken, result.token);
      writeSession(KEYS.customerEmail, email);
      setToken(result.token);
      setInfo("");
      await loadOrders(result.token);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function resendOrder(orderId: string) {
    if (!token) return;
    setResendingId(orderId);
    setError("");
    setInfo("");
    try {
      await api(`/orders/${orderId}/resend`, { method: "POST", token });
      setInfo("Đã gửi lại email vé. Vui lòng kiểm tra hộp thư.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setResendingId(null);
    }
  }

  function logout() {
    removeSession(KEYS.customerToken);
    removeSession(KEYS.customerEmail);
    setToken(null);
    setOrders(null);
    setStep("email");
    setCode("");
    setInfo("");
  }

  if (!mounted) {
    return (
      <section className="tile tile-parchment min-h-[60vh]">
        <div className="container-wide" aria-busy="true">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="mt-4 h-12 w-1/2" />
          <div className="mt-8 grid gap-5 lg:grid-cols-2">
            <Skeleton className="h-64 w-full rounded-card" />
            <Skeleton className="h-64 w-full rounded-card" />
          </div>
        </div>
      </section>
    );
  }

  return (
    <>
      <section className="relative isolate tile tile-royal overflow-hidden">
        <span
          aria-hidden="true"
          className="watermark absolute -right-10 top-10 hidden text-[150px] xl:block"
        >
          Mỹ Đình
        </span>
        <div className="relative container-wide">
          <p className="eyebrow text-gold">Vé của tôi</p>
          <h1 className="hero-display mt-4 text-white">
            {token ? "Vé của bạn" : "Tra cứu vé điện tử"}
          </h1>
          <p className="mt-5 max-w-[680px] text-[17px] leading-[1.6] text-cream/70">
            {token
              ? "Xem lại đơn hàng, mã QR và trạng thái soát vé. Bạn có thể gửi lại email vé bất cứ lúc nào."
              : "Nhập email đã mua vé để xem lại đơn hàng, mã QR và trạng thái soát vé. Không cần tìm lại email xác nhận."}
          </p>
        </div>
      </section>

      <section className="tile tile-parchment">
        <div className="container-wide">
          {error && (
            <div className="mb-5 max-w-[720px]">
              <Alert tone="error">{error}</Alert>
            </div>
          )}
          {info && (
            <div className="mb-5 max-w-[720px]">
              <Alert tone="success">{info}</Alert>
            </div>
          )}

          {!token ? (
            <div className="mx-auto w-full max-w-[480px] overflow-hidden rounded-card border border-[#C99700]/40 bg-white">
              <div className="bg-tile-1 px-6 py-5 text-cream">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gold">
                  Tra cứu vé
                </p>
                <p className="mt-1 text-xs leading-[1.5] text-cream/60">
                  Xác thực email để xem vé và mã QR
                </p>
              </div>
              <div className="p-6 sm:p-8">
              {step === "email" ? (
                <div className="space-y-5">
                  <div>
                    <p className="eyebrow text-[#5F6B76]">Bước 1</p>
                    <h2 className="mt-2 text-[26px] font-semibold">
                      Nhập email mua vé
                    </h2>
                    <p className="mt-2 text-sm leading-[1.5] text-[#3B4A5A]">
                      Chúng tôi gửi mã xác thực 6 số. Mã có hiệu lực 5 phút.
                    </p>
                  </div>
                  <div>
                    <label className="mb-2 block text-sm font-semibold" htmlFor="lookup-email">
                      Email
                    </label>
                    <Input
                      id="lookup-email"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      placeholder="ban@example.com"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                    />
                  </div>
                  <Button
                    className="w-full"
                    disabled={busy || !email.includes("@")}
                    onClick={requestOtp}
                  >
                    {busy ? "Đang gửi…" : "Gửi mã xác thực"}
                  </Button>
                </div>
              ) : (
                <div className="space-y-5">
                  <div>
                    <p className="eyebrow text-[#5F6B76]">Bước 2</p>
                    <h2 className="mt-2 text-[26px] font-semibold">
                      Nhập mã xác thực
                    </h2>
                    <p className="mt-2 text-sm leading-[1.5] text-[#3B4A5A]">
                      Mã đã gửi tới <strong>{email}</strong>.
                    </p>
                  </div>
                  <div>
                    <label className="mb-2 block text-sm font-semibold" htmlFor="lookup-code">
                      Mã 6 số
                    </label>
                    <Input
                      id="lookup-code"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      placeholder="000000"
                      className="text-center font-mono text-[28px] tracking-[0.3em]"
                      value={code}
                      onChange={(event) =>
                        setCode(event.target.value.replace(/\D/g, "").slice(0, 6))
                      }
                    />
                  </div>
                  <Button
                    className="w-full"
                    disabled={busy || code.length !== 6}
                    onClick={verify}
                  >
                    {busy ? "Đang kiểm tra…" : "Xem vé"}
                  </Button>
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <button
                      type="button"
                      className="focus-ring rounded text-action underline-offset-4 hover:underline disabled:text-[#5F6B76]"
                      disabled={resendIn > 0 || busy}
                      onClick={requestOtp}
                    >
                      {resendIn > 0 ? `Gửi lại sau ${resendIn}s` : "Gửi lại mã"}
                    </button>
                    <button
                      type="button"
                      className="focus-ring rounded text-[#5F6B76] underline-offset-4 hover:underline"
                      onClick={() => {
                        setStep("email");
                        setCode("");
                      }}
                    >
                      Đổi email
                    </button>
                  </div>
                </div>
              )}
              </div>
            </div>
          ) : (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-[#3B4A5A]">
                  Đang xem vé của <strong>{email || "email đã xác thực"}</strong>
                </p>
                <button
                  type="button"
                  className="focus-ring rounded text-sm font-semibold text-action underline-offset-4 hover:underline"
                  onClick={logout}
                >
                  Đăng xuất
                </button>
              </div>

              {!orders && error ? null : busy && !orders ? (
                <div className="mt-6 grid gap-5 lg:grid-cols-2" aria-busy="true">
                  <div className="flex items-center gap-3 rounded-card border border-hairline bg-white p-5">
                    <Spinner />
                    <Skeleton className="h-4 w-40" />
                  </div>
                  <Skeleton className="h-64 w-full rounded-card" />
                </div>
              ) : !orders || orders.length === 0 ? (
                <div className="mt-6 max-w-[640px]">
                  <Alert tone="info">
                    Email này chưa có đơn vé nào. Nếu bạn vừa mua vé, chờ vài giây
                    rồi tải lại trang.
                  </Alert>
                </div>
              ) : (
                <div className="mt-6 grid gap-5 lg:grid-cols-2">
                  {orders.map((order) => (
                    <article
                      key={order.id}
                      className="overflow-hidden rounded-card border border-[#C99700]/35 bg-white"
                    >
                      <div className="h-1 bg-gold" />
                      <div className="flex gap-4 border-b border-hairline bg-cream p-5">
                        <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-utility border border-gold/30 bg-tile-1">
                          <Image
                            src={order.event_poster_url ?? "/images/my-dinh-hero.jpg"}
                            alt={order.event_name}
                            fill
                            sizes="80px"
                            className="object-cover"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`rounded-full border px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] ${statusTone(
                                order.status,
                              )}`}
                            >
                              {STATUS_LABEL[order.status] ?? order.status}
                            </span>
                            <span className="text-xs text-[#5F6B76]">
                              {formatDateTime(order.created_at)}
                            </span>
                          </div>
                          <h2 className="mt-2 truncate text-[20px] font-semibold">
                            {order.event_name}
                          </h2>
                          <p className="mt-1 text-sm text-[#3B4A5A]">
                            {formatDateTime(order.event_starts_at)} ·{" "}
                            {order.total ? formatMoney(order.total) : ""}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-3 p-5">
                        {order.tickets.map((ticket) => (
                          <div
                            key={ticket.id}
                            className="flex flex-col gap-3 rounded-utility border border-gold/25 bg-cream p-3 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div>
                              <p className="text-sm font-semibold">
                                {ticket.zone_name}
                              </p>
                              <p className="mt-1 text-xs text-[#3B4A5A]">
                                {ticket.row_label} · ghế {ticket.seat_number}
                              </p>
                              <p className="mt-1 text-xs text-[#5F6B76]">
                                {ticket.status === "used" ? "Đã soát" : "Hợp lệ"}
                              </p>
                            </div>
                            {ticket.qr ? (
                              <div className="rounded border border-gold/30 bg-white p-2">
                                <QRCodeSVG value={ticket.qr} size={96} level="M" />
                              </div>
                            ) : (
                              <span className="text-xs text-[#5F6B76]">
                                QR mở sau khi BTC công bố
                              </span>
                            )}
                          </div>
                        ))}

                        <div className="flex flex-wrap gap-3 pt-1">
                          {order.status === "pending" ? (
                            <Link
                              href={`/checkout/${order.id}`}
                              className="focus-ring inline-flex min-h-11 items-center gap-2 rounded-full border border-[#E8C86A] bg-gold px-4 text-sm font-semibold text-[#0B1B2B] hover:bg-[#C9A227]"
                            >
                              Tiếp tục thanh toán
                              <ArrowIcon className="h-4 w-4" />
                            </Link>
                          ) : (
                            <button
                              type="button"
                              className="focus-ring inline-flex min-h-11 items-center gap-2 rounded-full border border-[#C99700]/40 px-4 text-sm font-semibold text-[#3B4A5A] hover:bg-cream disabled:opacity-50"
                              disabled={resendingId === order.id}
                              onClick={() => void resendOrder(order.id)}
                            >
                              {resendingId === order.id
                                ? "Đang gửi…"
                                : "Gửi lại email"}
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
