"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/card";
import { ArrowIcon, Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StepIndicator } from "@/components/ui/step-indicator";
import { api } from "@/lib/api/client";
import { ApiError, errorMessage } from "@/lib/api/errors";
import { KEYS, readSession, writeSession } from "@/lib/session";

export default function VerifyPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [resendIn, setResendIn] = useState(0);

  const admission = readSession(KEYS.admissionToken);

  useEffect(() => {
    if (!admission) router.replace("/queue");
  }, [admission, router]);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = window.setInterval(() => {
      setResendIn((value) => Math.max(0, value - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendIn]);

  async function requestOtp() {
    if (!admission) return;
    setBusy(true);
    setError("");
    setInfo("");
    try {
      await api("/auth/otp", {
        method: "POST",
        admission,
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
    if (!admission) return;
    setBusy(true);
    setError("");
    try {
      const result = await api<{ token: string }>("/auth/verify", {
        method: "POST",
        admission,
        body: JSON.stringify({ email, code }),
      });
      writeSession(KEYS.buyerToken, result.token);
      router.push("/seats");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="tile tile-parchment min-h-[calc(100vh-64px)]">
      <div className="mx-auto w-full max-w-[560px] px-5 sm:px-8">
        <StepIndicator current={2} />

        <div className="mt-7">
          <p className="eyebrow text-action">Xác thực</p>
          <h1 className="display-lg mt-4">Xác thực email</h1>
          <span
            aria-hidden="true"
            className="mt-5 block h-px w-14 bg-[#C99700]/70"
          />
          <p className="mt-5 text-[17px] leading-[1.6] tracking-[-0.374px] text-ink-soft">
            Mã 6 số giúp bảo vệ hạn mức vé của bạn. Mỗi email tối đa 4 vé.
          </p>
        </div>

        <div className="mt-8 overflow-hidden rounded-card border border-[#C99700]/40 bg-white">
          <div className="bg-tile-1 px-6 py-4 text-cream">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gold">
              Bảo mật tài khoản
            </p>
            <p className="mt-1 text-xs leading-[1.5] text-cream/60">
              OTP chỉ dùng một lần · Không chia sẻ với bất kỳ ai
            </p>
          </div>

          <div className="p-6 sm:p-8">
            {step === "email" ? (
              <div className="space-y-5">
                <div>
                  <label
                    className="mb-2 block text-sm font-semibold tracking-[-0.224px]"
                    htmlFor="email"
                  >
                    Email
                  </label>
                  <Input
                    id="email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    placeholder="ban@example.com"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                  />
                  <p className="fine-print mt-2 text-[#5F6B76]">
                    Dùng email thật để nhận vé. Chúng tôi không gửi quảng cáo.
                  </p>
                </div>
                <Button
                  className="w-full"
                  disabled={busy || !email.includes("@")}
                  onClick={requestOtp}
                >
                  {busy ? "Đang gửi…" : "Gửi mã xác thực"}
                  {!busy && <ArrowIcon />}
                </Button>
              </div>
            ) : (
              <div className="space-y-5">
                <p className="text-sm leading-[1.5] text-ink-soft">
                  Mã đã gửi tới{" "}
                  <strong className="font-semibold text-ink">{email}</strong>
                </p>
                <div>
                  <label
                    className="mb-2 block text-sm font-semibold tracking-[-0.224px]"
                    htmlFor="otp"
                  >
                    Mã 6 số
                  </label>
                  <Input
                    id="otp"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    placeholder="000000"
                    className="border-gold/40 text-center font-mono text-[30px] tracking-[0.32em]"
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
                  {busy ? "Đang kiểm tra…" : "Xác thực"}
                  {!busy && <ArrowIcon />}
                </Button>
                <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                  <button
                    className="focus-ring rounded text-action underline-offset-4 hover:underline disabled:text-[#5F6B76]"
                    disabled={resendIn > 0 || busy}
                    onClick={requestOtp}
                    type="button"
                  >
                    {resendIn > 0 ? `Gửi lại sau ${resendIn}s` : "Gửi lại mã"}
                  </button>
                  <button
                    className="focus-ring rounded text-[#5F6B76] underline-offset-4 hover:underline"
                    onClick={() => setStep("email")}
                    type="button"
                  >
                    Đổi email
                  </button>
                </div>
              </div>
            )}

            {info && (
              <div className="mt-5">
                <Alert tone="success">{info}</Alert>
              </div>
            )}
            {error && (
              <div className="mt-5">
                <Alert tone="error">{error}</Alert>
              </div>
            )}
          </div>
        </div>

        <p className="fine-print mt-6 text-center text-[#5F6B76]">
          Không chia sẻ mã OTP với bất kỳ ai.
        </p>
      </div>
    </section>
  );
}
