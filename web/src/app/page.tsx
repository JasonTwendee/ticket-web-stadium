import Image from "next/image";
import Link from "next/link";
import { Alert, SectionHeading } from "@/components/ui/card";
import { BrandMark, BrandSeal } from "@/components/layout/brand";
import { ArrowIcon } from "@/components/ui/button";
import { ZoneRibbon } from "@/components/event/zone-ribbon";
import { EventDirectory } from "@/features/event/event-directory";
import { HeroCarousel } from "@/features/event/hero-carousel";
import { listEvents } from "@/features/event/api";
import { EVENT_ID } from "@/lib/config";
import { formatDateTime } from "@/lib/format";
import type { EventList } from "@/lib/api/types";
import { zoneAccent } from "@/lib/zones";

export const revalidate = 5;

const primaryPill =
  "focus-ring active-scale inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-[#E8C86A] bg-gold px-7 py-3 text-[16px] font-semibold text-[#0B1B2B] transition-colors hover:bg-[#C9A227]";
const ghostPillDark =
  "focus-ring active-scale inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-gold/60 bg-black/25 px-7 py-3 text-[16px] font-semibold text-cream transition-colors hover:bg-gold/10";

const FEATURE_CARDS = [
  ["Chọn ghế", "Xem sơ đồ 3D và chọn đúng vị trí."],
  ["Giữ chỗ", "Ghế được giữ trong 10 phút."],
  ["Nhận vé", "Vé QR gửi về email sau thanh toán."],
] as const;

const STEPS = [
  [
    "Chọn sự kiện và hạng vé",
    "Xem lịch diễn, giá vé và chọn khu phù hợp.",
  ],
  [
    "Chọn ghế và giữ chỗ",
    "Chọn đúng vị trí trên sơ đồ. Ghế được giữ trong 10 phút.",
  ],
  [
    "Nhận vé có mã QR",
    "Sau thanh toán, email xác nhận gửi tới hộp thư của bạn.",
  ],
] as const;

const FAQ = [
  [
    "Vé và mã QR nằm ở đâu?",
    "Sau khi thanh toán, email xác nhận sẽ gửi tới địa chỉ bạn đã xác thực. Email có mã QR cho từng vé. Nếu chưa thấy, kiểm tra mục Spam/Quảng cáo hoặc mở nút “Xem vé trực tuyến”.",
  ],
  [
    "Tôi có thể đổi ghế hoặc thông tin không?",
    "Liên hệ hotro@vemydinh.vn trước giờ diễn để được hỗ trợ. Vé đã thanh toán không tự đổi trên web.",
  ],
  [
    "Vào cổng cần chuẩn bị gì?",
    "Mở mã QR trong email hoặc trang vé, tăng độ sáng màn hình. Mỗi mã chỉ được quét một lần.",
  ],
  [
    "Ghế được giữ trong bao lâu?",
    "Ghế được giữ 10 phút để bạn thanh toán. Hết thời gian, ghế sẽ tự động trả lại cho người khác.",
  ],
] as const;

export default async function HomePage() {
  let catalogue: EventList;
  try {
    catalogue = await listEvents();
  } catch {
    return (
      <section className="tile tile-royal min-h-[60vh]">
        <div className="container-text">
          <p className="eyebrow text-gold">Vé Mỹ Đình</p>
          <h1 className="hero-display mt-4 text-white">
            Sự kiện tại Mỹ Đình
          </h1>
          <div className="mt-8 max-w-[720px] rounded-card bg-white p-5">
            <Alert tone="error">
              Danh sách sự kiện đang được cập nhật. Vui lòng quay lại sau ít
              phút.
            </Alert>
          </div>
          <Link
            href="/staff/login"
            className="focus-ring mt-6 inline-flex min-h-11 items-center gap-2 text-gold underline-offset-4 hover:underline"
          >
            Dành cho nhân viên
            <ArrowIcon />
          </Link>
        </div>
      </section>
    );
  }

  const featured = catalogue.events[0];
  const featuredId = featured?.id ?? EVENT_ID;

  return (
    <>
      <section className="relative isolate flex min-h-[640px] items-center overflow-hidden bg-tile-1 text-cream sm:min-h-[720px]">
        <HeroCarousel />
        <div className="absolute inset-0 bg-gradient-to-b from-[#07121C]/85 via-[#0B1B2B]/80 to-[#0B1B2B]" />
        <div className="absolute inset-x-0 top-0 h-1 bg-gold" />
        <span
          aria-hidden="true"
          className="watermark absolute -right-10 top-28 hidden text-[180px] xl:block"
        >
          Mỹ Đình
        </span>

        <div className="relative container-wide py-20 sm:py-28">
          <div className="max-w-[900px] animate-fade-up">
            <div className="inline-flex items-center gap-2.5 rounded-full border border-gold/40 bg-black/30 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-gold backdrop-blur-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-gold animate-pulse-gold" />
              Vé chính thức · Mùa 2026
            </div>
            <h1 className="hero-display mt-6 text-white">
              Hòa mình cùng
              <br />
              <span className="text-gold">không khí sôi động</span>
              <br />
              ngay tại đây.
            </h1>
            <p className="lead mt-6 max-w-[660px] text-cream/85">
              Âm nhạc, thể thao và những đêm diễn đáng nhớ tại sân vận động
              Quốc gia Mỹ Đình. Chọn đúng chỗ, giữ chỗ thật, nhận vé ngay.
            </p>

            <div className="mt-9 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
              <Link href="#su-kien" className={primaryPill}>
                Xem sự kiện
                <ArrowIcon />
              </Link>
              <Link href={`/events/${featuredId}`} className={ghostPillDark}>
                Sự kiện nổi bật
              </Link>
            </div>

            <dl className="mt-12 grid max-w-[720px] grid-cols-3 gap-4 border-t border-gold/25 pt-7">
              {[
                ["50.000", "chỗ ngồi"],
                ["10 phút", "giữ chỗ"],
                ["1 lần", "quét QR"],
              ].map(([value, label]) => (
                <div key={label}>
                  <dt className="font-display text-[clamp(1.5rem,3vw,2.25rem)] font-semibold leading-none text-gold">
                    {value}
                  </dt>
                  <dd className="mt-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-cream/60">
                    {label}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>

        {featured && (
          <div className="absolute bottom-10 right-8 hidden w-[320px] xl:block">
            <div className="rounded-card border border-gold/30 bg-black/35 p-5 backdrop-blur-md">
              <p className="eyebrow text-gold">Sự kiện nổi bật</p>
              <p className="mt-3 text-[22px] font-semibold leading-tight text-white">
                {featured.name}
              </p>
              <p className="mt-2 text-sm text-cream/65">
                {formatDateTime(featured.starts_at)}
              </p>
              <Link
                href={`/events/${featured.id}`}
                className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-gold underline-offset-4 hover:underline"
              >
                Xem chi tiết
                <ArrowIcon />
              </Link>
            </div>
          </div>
        )}
      </section>

      <section className="border-b border-gold/20 bg-tile-1 py-4">
        <div className="container-wide">
          <ZoneRibbon dark />
        </div>
      </section>

      <section id="su-kien" className="tile tile-parchment scroll-mt-24">
        <div className="container-wide">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <SectionHeading
              eyebrow="Lịch diễn"
              title="Sự kiện đang mở bán"
              copy="Mỗi sự kiện có sơ đồ chỗ ngồi và các hạng vé riêng. Chọn sự kiện để xem chi tiết."
            />
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 rounded-full border border-gold/40 bg-white px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#3B4A5A]">
                <span className="h-2 w-2 rounded-full bg-[#2E7D32]" />
                {catalogue.events.length} sự kiện
              </span>
              <Link
                href="#ho-tro"
                className="focus-ring inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-action underline-offset-4 hover:underline"
              >
                Cần hỗ trợ?
                <ArrowIcon className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {catalogue.events.length === 0 ? (
            <div className="mt-8 max-w-[720px]">
              <Alert tone="info">
                Hiện chưa có sự kiện nào mở bán. Vui lòng quay lại sau.
              </Alert>
            </div>
          ) : (
            <EventDirectory events={catalogue.events} />
          )}
        </div>
      </section>

      <section className="tile tile-royal">
        <div className="container-wide grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <div>
            <BrandMark className="h-14 w-14 text-gold" />
            <p className="eyebrow mt-7 text-gold">Về Vé Mỹ Đình</p>
            <h2 className="display-lg mt-4 text-white">
              Một nơi để chọn{" "}
              <span className="text-gold">đúng chỗ</span> cho đêm diễn của bạn.
            </h2>
            <p className="mt-6 max-w-[560px] text-[17px] leading-[1.6] tracking-[-0.374px] text-cream/80">
              Vé Mỹ Đình là trang bán vé chính thức cho các sự kiện tại sân vận
              động Quốc gia Mỹ Đình. Bạn xem sự kiện, chọn hạng vé, chọn ghế và
              thanh toán trong một luồng liền mạch.
            </p>

            <div className="mt-8 grid gap-4 sm:grid-cols-3">
              {FEATURE_CARDS.map(([title, copy], index) => (
                <div
                  key={title}
                  className="rounded-card border border-gold/20 bg-white/[0.04] p-5"
                >
                  <span
                    aria-hidden="true"
                    className="block h-1 w-10 rounded-full"
                    style={{
                      backgroundColor: zoneAccent(
                        ["A", "B", "C"][index] ?? "A",
                      ),
                    }}
                  />
                  <p className="mt-4 text-sm font-semibold text-white">
                    {title}
                  </p>
                  <p className="mt-2 text-sm leading-[1.55] text-cream/65">
                    {copy}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="#su-kien" className={primaryPill}>
                Chọn sự kiện
                <ArrowIcon />
              </Link>
              <Link
                href="/staff/login"
                className="focus-ring inline-flex min-h-11 items-center gap-2 text-[16px] font-semibold text-gold underline-offset-4 hover:underline"
              >
                Dành cho nhân viên
                <ArrowIcon />
              </Link>
            </div>
          </div>

          <div className="relative">
            <div className="rounded-card border border-gold/30 p-2">
              <div className="relative aspect-[5/4] overflow-hidden rounded-card bg-tile-2">
                <Image
                  src="/images/my-dinh-stands.jpg"
                  alt="Khán đài sân vận động Quốc gia Mỹ Đình"
                  fill
                  sizes="(min-width: 1024px) 55vw, 100vw"
                  className="object-cover"
                />
                <div className="absolute bottom-5 left-5 right-5 rounded-card border border-gold/25 bg-black/40 p-5 backdrop-blur-sm">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gold">
                    Sân vận động Quốc gia Mỹ Đình
                  </p>
                  <p className="mt-2 text-sm leading-[1.6] text-cream/80">
                    Sức chứa lớn, sơ đồ khán đài rõ ràng, thuận tiện di chuyển
                    và soát vé tại cổng.
                  </p>
                </div>
              </div>
            </div>
            <BrandSeal className="absolute -bottom-6 -left-6 hidden sm:flex" />
          </div>
        </div>
      </section>

      <section id="ho-tro" className="tile tile-parchment scroll-mt-24">
        <div className="container-wide grid gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:items-start">
          <div>
            <SectionHeading
              eyebrow="Hướng dẫn nhanh"
              title="Mua vé trong 3 bước."
              copy="Từ lúc chọn sự kiện đến khi vào cổng, mọi thứ đều nằm trong một luồng đơn giản."
            />

            <ol className="mt-8 space-y-3">
              {STEPS.map(([title, copy], index) => (
                <li
                  key={title}
                  className="group flex gap-4 rounded-card border border-hairline bg-white p-5 transition-colors hover:border-[#C99700]"
                >
                  <span
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[15px] font-bold text-white"
                    style={{
                      backgroundColor: zoneAccent(
                        ["A", "B", "C"][index] ?? "A",
                      ),
                    }}
                  >
                    {index + 1}
                  </span>
                  <span>
                    <span className="block text-[16px] font-semibold text-ink">
                      {title}
                    </span>
                    <span className="mt-1 block text-sm leading-[1.55] text-ink-soft">
                      {copy}
                    </span>
                  </span>
                </li>
              ))}
            </ol>

            <div className="mt-6 rounded-card border border-gold/30 bg-tile-1 p-6 text-cream">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gold">
                Cần người hỗ trợ?
              </p>
              <div className="mt-3 flex flex-col gap-2 text-sm text-cream/75 sm:flex-row sm:items-center sm:justify-between">
                <a
                  className="focus-ring inline-flex min-h-11 items-center gap-2 font-semibold text-gold underline-offset-4 hover:underline"
                  href="mailto:hotro@vemydinh.vn"
                >
                  hotro@vemydinh.vn
                  <ArrowIcon className="h-4 w-4" />
                </a>
                <span>8:00 – 22:00 hằng ngày</span>
              </div>
            </div>
          </div>

          <div className="rounded-card border border-hairline bg-white p-6 sm:p-8">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-hairline pb-5">
              <div>
                <p className="eyebrow text-action">Hỗ trợ</p>
                <h3 className="mt-3 text-[24px] font-semibold tracking-[-0.02em]">
                  Câu hỏi thường gặp
                </h3>
              </div>
              <span className="rounded-full border border-gold/40 bg-cream px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8A6500]">
                Trả lời nhanh
              </span>
            </div>

            <div className="divide-y divide-hairline">
              {FAQ.map(([question, answer]) => (
                <details key={question} className="group py-5">
                  <summary className="focus-ring flex cursor-pointer list-none items-center justify-between gap-4 rounded text-[16px] font-semibold text-ink [&::-webkit-details-marker]:hidden">
                    <span>{question}</span>
                    <span
                      aria-hidden="true"
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-gold/50 text-[18px] font-normal leading-none text-[#8A6500] transition-transform duration-200 group-open:rotate-45"
                    >
                      +
                    </span>
                  </summary>
                  <p className="mt-3 pr-8 text-sm leading-[1.65] text-ink-soft">
                    {answer}
                  </p>
                </details>
              ))}
            </div>

            <div className="mt-6 flex flex-wrap gap-3 border-t border-hairline pt-5">
              <Link href="#su-kien" className={primaryPill}>
                Xem sự kiện
                <ArrowIcon />
              </Link>
              <a
                href="mailto:hotro@vemydinh.vn"
                className="focus-ring inline-flex min-h-11 items-center gap-2 text-[15px] font-semibold text-action underline-offset-4 hover:underline"
              >
                Gửi email hỗ trợ
                <ArrowIcon className="h-4 w-4" />
              </a>
            </div>
          </div>
        </div>
      </section>

      <section className="tile tile-royal">
        <div className="container-wide text-center">
          <p className="eyebrow text-gold">Sẵn sàng chưa?</p>
          <h2 className="hero-display mx-auto mt-4 max-w-[900px] text-white">
            Đêm diễn của bạn bắt đầu từ một chỗ ngồi.
          </h2>
          <p className="lead mx-auto mt-5 max-w-[620px] text-cream/75">
            Chọn sự kiện, chọn đúng vị trí và giữ chỗ trước khi mở bán.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link href="#su-kien" className={primaryPill}>
              Chọn sự kiện
              <ArrowIcon />
            </Link>
            <Link href="/my-tickets" className={ghostPillDark}>
              Tra cứu vé
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
