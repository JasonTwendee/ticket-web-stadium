import type { ReactNode } from "react";
import Link from "next/link";
import { BrandMark } from "@/components/layout/brand";
import { ArrowIcon } from "@/components/ui/button";
import { ZONE_ORDER, zoneAccent } from "@/lib/zones";

function MenuIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M4 7h16M4 12h16M4 17h16"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

const navLink =
  "focus-ring inline-flex min-h-11 items-center rounded-full px-1.5 text-sm font-medium text-cream/80 transition-colors hover:text-gold";

const goldCta =
  "focus-ring active-scale inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[#E8C86A] bg-gold px-5 text-sm font-semibold text-[#0B1B2B] transition-colors hover:bg-[#C9A227]";

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-t-2 border-b-[#C99700]/30 border-t-gold bg-[#07121C]/95 text-cream backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-5 sm:px-8">
        <Link
          href="/"
          className="focus-ring flex shrink-0 items-center gap-3 rounded-md"
        >
          <BrandMark className="h-8 w-8 text-gold" />
          <span className="flex flex-col leading-none">
            <span className="text-[15px] font-semibold tracking-[-0.01em]">
              Vé Mỹ Đình
            </span>
            <span className="mt-1 hidden text-[9px] font-semibold uppercase tracking-[0.22em] text-gold/80 sm:block">
              Official ticketing
            </span>
          </span>
        </Link>

        <nav
          aria-label="Điều hướng chính"
          className="hidden items-center gap-6 md:flex"
        >
          <Link className={navLink} href="/#su-kien">
            Sự kiện
          </Link>
          <Link className={navLink} href="/#ho-tro">
            Hướng dẫn
          </Link>
          <Link className={navLink} href="/my-tickets">
            Vé của tôi
          </Link>
          <Link className={navLink} href="/staff/login">
            Nhân viên
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          <Link href="/#su-kien" className={`${goldCta} hidden sm:inline-flex`}>
            Mua vé
            <ArrowIcon />
          </Link>
          <details className="relative md:hidden">
            <summary
              className="focus-ring flex h-11 w-11 cursor-pointer list-none items-center justify-center rounded-full border border-[#C99700]/40 text-cream [&::-webkit-details-marker]:hidden"
              aria-label="Mở menu"
            >
              <MenuIcon />
            </summary>
            <div className="absolute right-0 top-12 z-50 w-64 overflow-hidden rounded-card border border-[#C99700]/40 bg-[#07121C] text-sm">
              <div className="h-0.5 w-full bg-gold" />
              <nav
                aria-label="Điều hướng di động"
                className="flex flex-col p-2"
              >
                <Link
                  className="focus-ring rounded-lg px-3 py-3 text-cream/90 hover:bg-white/5 hover:text-gold"
                  href="/#su-kien"
                >
                  Sự kiện
                </Link>
                <Link
                  className="focus-ring rounded-lg px-3 py-3 text-cream/90 hover:bg-white/5 hover:text-gold"
                  href="/#ho-tro"
                >
                  Hướng dẫn
                </Link>
                <Link
                  className="focus-ring rounded-lg px-3 py-3 text-cream/90 hover:bg-white/5 hover:text-gold"
                  href="/my-tickets"
                >
                  Vé của tôi
                </Link>
                <Link
                  className="focus-ring rounded-lg px-3 py-3 text-cream/90 hover:bg-white/5 hover:text-gold"
                  href="/staff/login"
                >
                  Nhân viên
                </Link>
                <Link
                  href="/#su-kien"
                  className="focus-ring mt-2 inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[#E8C86A] bg-gold px-4 font-semibold text-[#0B1B2B]"
                >
                  Mua vé
                  <ArrowIcon />
                </Link>
                <p className="px-3 pb-2 pt-4 text-[10px] uppercase tracking-[0.18em] text-cream/60">
                  Hỗ trợ 8:00 – 22:00
                </p>
              </nav>
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}

function FooterColumn({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gold">
        {title}
      </p>
      <ul className="mt-4 space-y-2.5 text-sm text-[#F4DFC4]">{children}</ul>
    </div>
  );
}

export function Footer() {
  return (
    <footer className="relative overflow-hidden border-t border-[#C99700]/45 bg-[#07121C] text-cream">
      <div aria-hidden="true" className="flex h-1.5 w-full">
        {ZONE_ORDER.map((code) => (
          <span
            key={code}
            className="flex-1"
            style={{ backgroundColor: zoneAccent(code) }}
          />
        ))}
      </div>

      <div className="relative mx-auto w-full max-w-[1200px] px-5 py-12 sm:px-8 sm:py-16">
        <span
          aria-hidden="true"
          className="watermark absolute -right-6 top-8 hidden text-[140px] lg:block"
        >
          Mỹ Đình
        </span>

        <div className="relative">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-6 border-b border-[#1E3045] pb-8">
            <div className="flex items-center gap-4">
              <BrandMark className="h-12 w-12 text-gold" />
              <div>
                <p className="font-display text-3xl font-semibold tracking-[-0.03em] text-white">
                  Vé Mỹ Đình
                </p>
                <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.22em] text-gold/80">
                  Official ticketing · 2026
                </p>
              </div>
            </div>
            <p className="max-w-[380px] text-sm leading-[1.65] text-[#D8C3A5]">
              Vé chính thức cho các sự kiện tại sân vận động Quốc gia Mỹ Đình.
              Chọn chỗ trực quan, nhận vé điện tử và bước vào đêm diễn.
            </p>
          </div>

          <div className="relative grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <FooterColumn title="Sự kiện">
              <li>
                <Link className="hover:text-gold" href="/#su-kien">
                  Đang mở bán
                </Link>
              </li>
              <li>
                <Link className="hover:text-gold" href="/#ho-tro">
                  Hướng dẫn mua vé
                </Link>
              </li>
              <li>
                <Link className="hover:text-gold" href="/my-tickets">
                  Tra cứu vé
                </Link>
              </li>
            </FooterColumn>
            <FooterColumn title="Hỗ trợ">
              <li>
                <a className="hover:text-gold" href="mailto:hotro@vemydinh.vn">
                  hotro@vemydinh.vn
                </a>
              </li>
              <li>
                <Link className="hover:text-gold" href="/seats">
                  Chọn ghế
                </Link>
              </li>
              <li>
                <Link className="hover:text-gold" href="/#ho-tro">
                  Câu hỏi thường gặp
                </Link>
              </li>
            </FooterColumn>
            <FooterColumn title="Nhân viên">
              <li>
                <Link className="hover:text-gold" href="/staff/login">
                  Đăng nhập
                </Link>
              </li>
              <li>
                <Link className="hover:text-gold" href="/staff/scan">
                  Soát vé
                </Link>
              </li>
              <li>
                <Link className="hover:text-gold" href="/staff/events">
                  Quản lý sự kiện
                </Link>
              </li>
            </FooterColumn>
            <FooterColumn title="Về Vé Mỹ Đình">
              <li>
                <Link className="hover:text-gold" href="/terms">
                  Điều khoản
                </Link>
              </li>
              <li>
                <Link className="hover:text-gold" href="/privacy">
                  Bảo mật
                </Link>
              </li>
              <li>
                <Link className="hover:text-gold" href="/refund-policy">
                  Hoàn vé
                </Link>
              </li>
              <li>
                <Link className="hover:text-gold" href="/anti-speculation">
                  Chống đầu cơ
                </Link>
              </li>
            </FooterColumn>
          </div>

          <div className="relative mt-10 flex flex-col gap-3 border-t border-[#1E3045] pt-6 text-xs leading-[1.5] text-[#D8C3A5] sm:flex-row sm:items-center sm:justify-between">
            <p>© 2026 Vé Mỹ Đình. Mỗi mã QR chỉ được sử dụng một lần tại cổng.</p>
            <p className="text-gold/80">
              Thanh toán an toàn · Vé QR một lần · Hỗ trợ 8:00 – 22:00
            </p>
          </div>

          <p className="relative mt-4 text-xs leading-[1.5] text-[#7C8794]">
            Ảnh minh họa:{" "}
            <a
              className="underline underline-offset-2 hover:text-gold"
              href="https://commons.wikimedia.org/wiki/File:My_Dinh_National_Stadium_-_31st_SEA_Games_Men%27s_Football_Final.jpg"
              target="_blank"
              rel="noreferrer"
            >
              Louis Anderson
            </a>{" "}
            (CC BY-SA 4.0),{" "}
            <a
              className="underline underline-offset-2 hover:text-gold"
              href="https://commons.wikimedia.org/wiki/File:Kh%C3%A1n_%C4%91%C3%A0i_B_-_S%C3%A2n_v%E1%BA%ADn_%C4%91%E1%BB%99ng_Qu%E1%BB%91c_gia_M%E1%BB%B9_%C4%90%C3%ACnh.jpg"
              target="_blank"
              rel="noreferrer"
            >
              NamHyHoangPhong
            </a>{" "}
            (CC BY 3.0), Shixart1985 (CC BY 2.0).
          </p>
        </div>
      </div>
    </footer>
  );
}
