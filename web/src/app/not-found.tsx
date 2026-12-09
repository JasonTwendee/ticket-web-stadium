import Link from "next/link";

export default function NotFound() {
  return (
    <section className="relative isolate flex min-h-[60vh] items-center overflow-hidden bg-tile-1 py-16 text-cream">
      <span
        aria-hidden="true"
        className="watermark absolute -right-8 top-10 hidden text-[140px] lg:block"
      >
        Mỹ Đình
      </span>
      <div className="relative container-text max-w-[560px]">
        <p className="eyebrow text-gold">404</p>
        <h1 className="display-lg mt-4 text-white">Không tìm thấy.</h1>
        <span
          aria-hidden="true"
          className="mt-5 block h-px w-14 bg-gold/70"
        />
        <p className="mt-5 text-[17px] leading-[1.6] tracking-[-0.374px] text-cream/70">
          Trang hoặc đơn vé không tồn tại.
        </p>
        <Link
          href="/"
          className="focus-ring active-scale mt-7 inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-[#E8C86A] bg-gold px-7 text-[16px] font-semibold text-[#0B1B2B] transition-colors hover:bg-[#C9A227]"
        >
          Về trang sự kiện
        </Link>
      </div>
    </section>
  );
}
