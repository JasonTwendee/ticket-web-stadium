"use client";

import Image from "next/image";
import { Alert } from "@/components/ui/card";
import { BrandMark } from "@/components/layout/brand";
import { Skeleton, Spinner } from "@/components/ui/loading";
import { useQueue } from "@/features/queue/use-queue";

export default function QueuePage() {
  const { state, position, message } = useQueue();

  return (
    <section className="relative isolate flex min-h-[calc(100vh-64px)] items-center overflow-hidden bg-tile-1 py-16 text-cream">
      <Image
        src="/images/my-dinh-hero.jpg"
        alt=""
        fill
        priority
        sizes="100vw"
        className="object-cover opacity-35"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#07121C]/85 via-[#0B1B2B]/85 to-[#0B1B2B]" />
      <div className="absolute inset-x-0 top-0 h-1 bg-gold" />
      <span
        aria-hidden="true"
        className="watermark absolute -right-10 top-16 hidden text-[150px] xl:block"
      >
        Mỹ Đình
      </span>

      <div className="relative container-text text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-gold/50 bg-black/30">
          <BrandMark className="h-8 w-8 text-gold" />
        </div>
        <p className="eyebrow mt-6 text-gold">Bước 1/5 · Phòng chờ</p>
        <h1 className="hero-display mt-4 text-white">Phòng chờ</h1>
        <p className="lead mx-auto mt-5 max-w-[600px] text-cream/70">
          Để ai cũng có thời gian chọn chỗ, bạn đang được xếp hàng cùng những
          người mua khác.
        </p>

        {state === "loading" && (
          <div
            role="status"
            aria-busy="true"
            className="mx-auto mt-12 flex max-w-[420px] flex-col items-center gap-5"
          >
            <div className="relative flex h-20 w-20 items-center justify-center">
              <span className="absolute inset-0 rounded-full border border-gold/20" />
              <span className="absolute inset-2 rounded-full border border-gold/35 animate-pulse-gold" />
              <Spinner className="h-7 w-7" />
            </div>
            <div className="w-full space-y-2">
              <Skeleton className="mx-auto h-3 w-40 bg-white/10" />
              <Skeleton className="mx-auto h-2 w-24 bg-white/10" />
            </div>
            <span className="sr-only">Đang vào hàng chờ</span>
          </div>
        )}

        {state === "waiting" && (
          <div className="mx-auto mt-12 max-w-[560px] rounded-card border border-gold/30 bg-black/30 p-8 backdrop-blur-md">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gold">
              Vị trí của bạn
            </p>
            <p className="mt-3 font-display text-[clamp(5rem,14vw,8rem)] font-semibold leading-none tracking-[-0.04em] text-gold tabular-nums">
              {position?.toLocaleString("vi-VN") ?? "—"}
            </p>
            <p className="mt-5 text-[17px] leading-[1.6] text-cream/70">
              Bạn sẽ tự chuyển khi đến lượt.
            </p>
            <div className="mx-auto mt-8 h-1 max-w-[320px] overflow-hidden rounded-full bg-white/10">
              <div className="h-full w-1/3 bg-gold animate-pulse-gold" />
            </div>
          </div>
        )}

        {state === "admitted" && (
          <div
            role="status"
            aria-busy="true"
            className="mx-auto mt-12 flex max-w-[420px] flex-col items-center gap-4 rounded-card border border-gold/30 bg-black/30 p-8 backdrop-blur-md"
          >
            <Spinner className="h-7 w-7" />
            <span className="sr-only">Đã đến lượt, đang chuyển bước</span>
          </div>
        )}

        {state === "error" && (
          <div className="mx-auto mt-10 max-w-[520px] text-left">
            <Alert tone="error">
              {message || "Không kết nối được hàng chờ."}
            </Alert>
            <p className="mt-3 text-center text-sm text-cream/60">
              Hệ thống sẽ tự thử lại. Bạn có thể tải lại trang.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
