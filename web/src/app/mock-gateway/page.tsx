"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/card";
import { ArrowIcon, Button } from "@/components/ui/button";
import { api } from "@/lib/api/client";
import { Skeleton, Spinner } from "@/components/ui/loading";
import { errorMessage } from "@/lib/api/errors";
import { KEYS, readSession } from "@/lib/session";

type Outcome = "success" | "fail";

export default function MockGatewayPage() {
  const router = useRouter();
  const [payToken, setPayToken] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const initialized = useRef(false);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    const hash = window.location.hash;
    const token = hash.startsWith("#t=") ? hash.slice(3) : null;
    setPayToken(token);
    setReady(true);
    if (hash) window.history.replaceState(null, "", window.location.pathname);
  }, []);

  async function complete(outcome: Outcome) {
    if (!payToken) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api("/mock-gateway/complete", {
        method: "POST",
        body: JSON.stringify({ pay_token: payToken, outcome }),
      });
      setMessage("Đã xác nhận giao dịch. Đang quay lại đơn vé…");
      const orderId = readSession(KEYS.orderId);
      window.setTimeout(() => {
        if (orderId) router.push(`/checkout/${orderId}`);
      }, 1500);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="relative isolate flex min-h-[calc(100vh-64px)] items-center overflow-hidden bg-tile-1 py-14 text-cream">
      <span
        aria-hidden="true"
        className="watermark absolute -right-8 top-12 hidden text-[140px] lg:block"
      >
        Mỹ Đình
      </span>
      <div className="relative mx-auto w-full max-w-[560px] px-5 sm:px-8">
        <p className="eyebrow text-gold">Cổng thanh toán</p>
        <h1 className="hero-display mt-4 text-white">
          Xác nhận thanh toán.
        </h1>
        <p className="mt-5 text-[17px] leading-[1.6] tracking-[-0.374px] text-cream/70">
          Vui lòng kiểm tra số tiền và thông tin đơn vé trước khi hoàn tất giao
          dịch.
        </p>

        {ready && !payToken && (
          <div className="mt-6">
            <Alert tone="error">
              Phiên thanh toán không hợp lệ. Vui lòng quay lại đơn vé và thử lại.
            </Alert>
          </div>
        )}

        <div className="mt-8 overflow-hidden rounded-card border border-gold/30 bg-white text-ink">
          <div className="bg-tile-2 px-6 py-4 text-cream">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gold">
              Giao dịch bảo mật
            </p>
            <p className="mt-1 text-xs text-cream/60">
              Vé QR sẽ được gửi về email sau khi thanh toán
            </p>
          </div>
          <div className="p-6 sm:p-8">
            {!ready ? (
              <div className="space-y-3">
                <div className="flex items-center gap-3 text-sm text-[#5F6B76]">
                  <Spinner />
                  <Skeleton className="h-4 w-32" />
                </div>
                <Skeleton className="h-11 w-full rounded-full" />
                <Skeleton className="h-11 w-full rounded-full" />
              </div>
            ) : (
              <div className="space-y-3">
                <Button
                  className="w-full"
                  disabled={busy || !payToken}
                  onClick={() => complete("success")}
                >
                  {busy ? "Đang xử lý…" : "Thanh toán thành công"}
                  {!busy && <ArrowIcon />}
                </Button>
                <Button
                  variant="secondary"
                  className="w-full"
                  disabled={busy || !payToken}
                  onClick={() => complete("fail")}
                >
                  Hủy giao dịch
                </Button>
              </div>
            )}

            <p className="fine-print mt-5 text-[#5F6B76]">
              Giao dịch được bảo mật. Không chia sẻ mã xác nhận cho người khác.
            </p>
          </div>
        </div>

        {message && (
          <div className="mt-6">
            <Alert tone="success">{message}</Alert>
          </div>
        )}
        {error && (
          <div className="mt-6">
            <Alert tone="error">{error}</Alert>
          </div>
        )}
      </div>
    </section>
  );
}
