"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import { KEYS, readSession, writeSession } from "@/lib/session";

export default function StaffLoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (readSession(KEYS.staffToken)) {
      const role = readSession(KEYS.staffRole);
      router.replace(role === "admin" ? "/staff/stats" : "/staff/scan");
    }
  }, [router]);

  async function submit() {
    setBusy(true);
    setError("");
    try {
      const result = await api<{ token: string; role: string }>("/staff/login", {
        method: "POST",
        body: JSON.stringify({ username, password }),
      });
      writeSession(KEYS.staffToken, result.token);
      writeSession(KEYS.staffRole, result.role);
      router.push(result.role === "admin" ? "/staff/stats" : "/staff/scan");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="flex min-h-[calc(100vh-64px)] items-center bg-parchment py-14">
      <div className="mx-auto w-full max-w-[460px] px-5 sm:px-8">
        <p className="eyebrow text-[#5f6b76]">Khu vực nội bộ</p>
        <h1 className="display-lg mt-3">Đăng nhập nhân viên</h1>
        <p className="mt-3 text-[17px] leading-[1.47] tracking-[-0.374px] text-[#3b4a5a]">
          Dùng tài khoản được cấp để soát vé hoặc xem doanh số.
        </p>

        <div className="mt-8 rounded-card border border-hairline bg-white p-6 sm:p-8">
          <div className="space-y-5">
            <div>
              <label
                className="mb-2 block text-sm font-semibold tracking-[-0.224px]"
                htmlFor="username"
              >
                Tên đăng nhập
              </label>
              <Input
                id="username"
                value={username}
                autoComplete="username"
                onChange={(event) => setUsername(event.target.value)}
              />
            </div>
            <div>
              <label
                className="mb-2 block text-sm font-semibold tracking-[-0.224px]"
                htmlFor="password"
              >
                Mật khẩu
              </label>
              <Input
                id="password"
                type="password"
                value={password}
                autoComplete="current-password"
                onChange={(event) => setPassword(event.target.value)}
              />
            </div>
            <Button
              className="w-full"
              disabled={busy || !username || !password}
              onClick={submit}
            >
              {busy ? "Đang đăng nhập…" : "Đăng nhập"}
            </Button>
            {error && <Alert tone="error">{error}</Alert>}
          </div>
        </div>

        <p className="fine-print mt-6 text-center text-[#5f6b76]">
          Tài khoản do ban tổ chức cấp. Nếu cần hỗ trợ, liên hệ quản trị hệ
          thống.
        </p>
      </div>
    </section>
  );
}
