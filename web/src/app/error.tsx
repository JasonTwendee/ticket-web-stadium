"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <section className="relative isolate flex min-h-[60vh] items-center overflow-hidden bg-tile-1 py-16 text-cream">
      <span
        aria-hidden="true"
        className="watermark absolute -right-8 top-10 hidden text-[140px] lg:block"
      >
        Mỹ Đình
      </span>
      <div className="relative container-text max-w-[560px]">
        <p className="eyebrow text-gold">Có lỗi</p>
        <h1 className="display-lg mt-4 text-white">Không tải được trang.</h1>
        <span
          aria-hidden="true"
          className="mt-5 block h-px w-14 bg-gold/70"
        />
        <p className="mt-5 text-[17px] leading-[1.6] tracking-[-0.374px] text-cream/70">
          Vui lòng thử lại sau ít phút. Nếu vẫn gặp lỗi, liên hệ
          hotro@vemydinh.vn để được hỗ trợ.
        </p>
        <div className="mt-7">
          <Button onClick={() => reset()}>Thử lại</Button>
        </div>
      </div>
    </section>
  );
}
