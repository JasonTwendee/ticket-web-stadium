"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/card";
import { Spinner } from "@/components/ui/loading";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Scanner } from "@/features/staff/scanner";
import { api } from "@/lib/api/client";
import { ApiError, errorMessage } from "@/lib/api/errors";
import { formatDateTime } from "@/lib/format";
import { KEYS, ensureDeviceId, readSession, writeSession } from "@/lib/session";

type CheckinResult = {
  result: string;
  ticket?: {
    id: string;
    zone_name: string;
    row_label: string;
    seat_number: number;
    status: string;
  };
  first_scan?: { at: string; gate: string };
};

function playTone(ok: boolean) {
  try {
    const AudioCtor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtor) return;
    const ctx = new AudioCtor();
    const oscillator = ctx.createOscillator();
    oscillator.frequency.value = ok ? 880 : 220;
    oscillator.connect(ctx.destination);
    oscillator.start();
    oscillator.stop(ctx.currentTime + 0.15);
  } catch {
    // sound is best-effort
  }
}

const LABELS: Record<string, string> = {
  accepted: "Hợp lệ",
  already_used: "Vé đã được soát",
  revoked: "Vé đã bị thu hồi",
  invalid_signature: "QR không hợp lệ",
  wrong_event: "Sai sự kiện",
  not_found: "Không tìm thấy vé",
};

export default function StaffScanPage() {
  const router = useRouter();
  const [gate, setGate] = useState(readSession(KEYS.gate) ?? "G1");
  const [manual, setManual] = useState("");
  const [result, setResult] = useState<CheckinResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [mounted, setMounted] = useState(false);
  const lastScan = useRef<{ text: string; at: number }>({ text: "", at: 0 });
  const token = readSession(KEYS.staffToken);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!token) router.replace("/staff/login");
  }, [router, token]);

  async function submit(text: string) {
    if (!token || !text.trim() || busy) return;
    const now = Date.now();
    if (lastScan.current.text === text && now - lastScan.current.at < 3000) return;
    lastScan.current = { text, at: now };
    setBusy(true);
    setError("");
    try {
      const response = await api<CheckinResult>("/checkin", {
        method: "POST",
        token,
        body: JSON.stringify({
          qr: text.trim(),
          gate,
          device_id: ensureDeviceId(),
        }),
      });
      setResult(response);
      playTone(response.result === "accepted");
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate(response.result === "accepted" ? 80 : [80, 60, 80]);
      }
      window.setTimeout(() => setResult(null), 2000);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.replace("/staff/login");
      } else {
        setError(errorMessage(err));
      }
    } finally {
      setBusy(false);
    }
  }

  if (!mounted || !token) {
    return (
      <section className="flex min-h-[50vh] items-center bg-[#0B1B2B] text-[#FBF7EF]">
        <div className="container-text">
          <p className="text-[#D8C3A5]">Đang chuyển tới đăng nhập…</p>
        </div>
      </section>
    );
  }

  return (
    <section className="min-h-[calc(100vh-64px)] bg-[#0B1B2B] py-10 text-[#FBF7EF]">
      <div className="container-wide">
        <div className="flex flex-col gap-5 border-b border-white/15 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow text-[#D4AF37]">Khu vực cổng</p>
            <h1 className="display-lg mt-2 text-white">Soát vé</h1>
            <p className="mt-2 text-[17px] text-[#D8C9B0]">
              Quét QR hoặc dán mã thủ công. Kết quả hiển thị toàn màn hình.
            </p>
          </div>
          <div className="w-32">
            <label
              className="mb-2 block text-xs font-semibold uppercase tracking-[0.14em] text-white/60"
              htmlFor="gate"
            >
              Cổng
            </label>
            <Input
              id="gate"
              value={gate}
              onChange={(event) => {
                setGate(event.target.value);
                writeSession(KEYS.gate, event.target.value);
              }}
            />
          </div>
        </div>

        {error && (
          <div className="mt-5 max-w-[640px]">
            <Alert tone="error">{error}</Alert>
          </div>
        )}

        <div className="mt-7 grid gap-6 lg:grid-cols-[minmax(0,1fr)_420px]">
          <div className="rounded-card border border-white/15 bg-tile-2 p-4 sm:p-6">
            <Scanner onResult={(text) => void submit(text)} />
            <p className="fine-print mt-3 text-[#D8C9B0]">
              Camera cần HTTPS. Nếu không mở được, dùng ô dán mã bên cạnh.
            </p>
          </div>

          <div className="rounded-card bg-white p-6 text-ink">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#5F6B76]">
              Nhập thủ công
            </p>
            <label
              className="mt-4 block text-sm font-semibold"
              htmlFor="manual"
            >
              Dán mã QR
            </label>
            <Textarea
              id="manual"
              className="mt-2 font-mono text-xs"
              value={manual}
              onChange={(event) => setManual(event.target.value)}
              placeholder="T1...."
            />
            <Button
              className="mt-4 w-full"
              disabled={busy || !manual.trim()}
              onClick={() => void submit(manual)}
            >
              {busy ? "Đang kiểm tra…" : "Soát vé"}
            </Button>
            <p className="fine-print mt-3 text-[#5F6B76]">
              Mỗi vé chỉ được chấp nhận một lần. Quét lại sẽ báo lần soát đầu.
            </p>
          </div>
        </div>
      </div>

      {result && (
        <div
          role="status"
          className={`fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 p-6 text-center text-white ${
            result.result === "accepted" ? "bg-[#1d5b34]" : "bg-[#8b1a12]"
          }`}
        >
          <p className="text-[clamp(2.5rem,8vw,4.5rem)] font-semibold leading-none tracking-[-0.03em]">
            {LABELS[result.result] ?? result.result}
          </p>
          {result.ticket && (
            <p className="text-[21px]">
              {result.ticket.zone_name} · {result.ticket.row_label} · ghế{" "}
              {result.ticket.seat_number}
            </p>
          )}
          {result.first_scan && (
            <p className="max-w-[520px] text-sm text-white/80">
              Lần đầu: {formatDateTime(result.first_scan.at)} tại cổng{" "}
              {result.first_scan.gate}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
