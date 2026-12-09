import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SectionHeading } from "@/components/ui/card";
import { ArrowIcon } from "@/components/ui/button";
import { BrandSeal } from "@/components/layout/brand";
import { TicketArt } from "@/components/tickets/ticket-art";
import { StadiumMap3D } from "@/components/event/stadium-map-3d";
import { ZoneRibbon } from "@/components/event/zone-ribbon";
import { Countdown } from "@/features/event/countdown";
import { HeroCarousel } from "@/features/event/hero-carousel";
import { getEvent } from "@/features/event/api";
import { formatDateTime, formatMoney } from "@/lib/format";
import type { Event } from "@/lib/api/types";
import { accentInk, withAlpha, zoneAccent } from "@/lib/zones";

export const revalidate = 5;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  try {
    const event = await getEvent(id);
    return {
      title: `${event.name} — Vé Mỹ Đình`,
      description:
        event.description ??
        `Đặt vé ${event.name} tại ${event.venue}. Chọn chỗ trực quan và nhận vé điện tử.`,
      openGraph: {
        title: `${event.name} — Vé Mỹ Đình`,
        description: event.description ?? `Đặt vé tại ${event.venue}.`,
        images: [event.poster_url ?? "/images/my-dinh-hero.jpg"],
        locale: "vi_VN",
        type: "website",
      },
    };
  } catch {
    return { title: "Sự kiện — Vé Mỹ Đình" };
  }
}

const primaryPill =
  "focus-ring active-scale inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-[#E8C86A] bg-gold px-7 py-3 text-[16px] font-semibold text-[#0B1B2B] transition-colors hover:bg-[#C9A227]";
const ghostPillDark =
  "focus-ring active-scale inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-gold/60 bg-black/25 px-7 py-3 text-[16px] font-semibold text-cream transition-colors hover:bg-gold/10";

export default async function EventDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let event: Event;
  try {
    event = await getEvent(id);
  } catch {
    notFound();
  }

  const saleOpen = new Date(event.server_time) >= new Date(event.sale_opens_at);
  const minPrice =
    event.zones.length > 0
      ? Math.min(...event.zones.map((zone) => zone.price))
      : 0;
  const totalAvailable = event.zones.reduce(
    (sum, zone) => sum + zone.available,
    0,
  );
  const poster = event.poster_url ?? "/images/my-dinh-hero.jpg";
  const lineup = event.lineup ?? [];
  const gallery = event.gallery ?? [];
  const faq = event.faq ?? [];
  const duration = event.duration_minutes
    ? `${Math.floor(event.duration_minutes / 60)} giờ${
        event.duration_minutes % 60
          ? ` ${event.duration_minutes % 60} phút`
          : ""
      }`
    : "Đang cập nhật";
  const ageLimit =
    event.age_limit && event.age_limit > 0
      ? `Từ ${event.age_limit} tuổi`
      : "Mọi lứa tuổi";
  const statPrice = minPrice > 0 ? formatMoney(minPrice) : "Đang cập nhật";

  return (
    <>
      <section className="relative isolate flex min-h-[680px] items-end overflow-hidden bg-tile-1 text-cream sm:min-h-[760px]">
        <HeroCarousel poster={poster} posterAlt={event.name} />
        <div className="absolute inset-0 bg-gradient-to-b from-[#07121C]/75 via-[#0B1B2B]/75 to-[#0B1B2B]" />
        <div className="absolute inset-x-0 top-0 h-1 bg-gold" />
        <span
          aria-hidden="true"
          className="watermark absolute -right-10 top-28 hidden text-[170px] xl:block"
        >
          {event.category ?? "Mỹ Đình"}
        </span>

        <div className="relative container-wide pb-14 pt-28 sm:pb-20 sm:pt-36">
          <div className="max-w-[940px] animate-fade-up">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-gold/40 bg-black/30 px-4 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-gold backdrop-blur-sm">
                {event.category ?? "Sự kiện"}
              </span>
              <span className="rounded-full border border-white/20 bg-black/30 px-4 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-cream/80 backdrop-blur-sm">
                {formatDateTime(event.starts_at)}
              </span>
              <span className="rounded-full border border-white/20 bg-black/30 px-4 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-cream/80 backdrop-blur-sm">
                {event.venue}
              </span>
            </div>

            <h1 className="hero-display mt-6 max-w-[920px] text-white">
              {event.name}
            </h1>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 rounded-full border border-gold/50 bg-black/35 px-4 py-2 text-sm text-cream backdrop-blur-sm">
                <span className="h-1.5 w-1.5 rounded-full bg-gold animate-pulse-gold" />
                {saleOpen ? (
                  <span>Đang mở bán</span>
                ) : (
                  <Countdown
                    target={event.sale_opens_at}
                    serverTime={event.server_time}
                    prefix="Mở bán sau"
                  />
                )}
              </span>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/25 px-4 py-2 text-sm text-cream/70 backdrop-blur-sm">
                Giữ chỗ 10 phút
              </span>
            </div>

            <div className="mt-8 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
              <Link
                href={saleOpen ? `/queue?event=${event.id}` : "#hang-ve"}
                className={primaryPill}
              >
                {saleOpen ? "Mua vé" : "Xem hạng vé"}
                <ArrowIcon />
              </Link>
              <Link href="#so-do" className={ghostPillDark}>
                Xem sơ đồ
              </Link>
            </div>

            <dl className="mt-12 grid max-w-[760px] grid-cols-3 gap-4 border-t border-gold/25 pt-7">
              {[
                [event.zones.length.toLocaleString("vi-VN"), "khu vé"],
                [totalAvailable.toLocaleString("vi-VN"), "chỗ còn lại"],
                [statPrice, "giá từ"],
              ].map(([value, label]) => (
                <div key={label}>
                  <dt className="font-display text-[clamp(1.35rem,2.6vw,2rem)] font-semibold leading-none text-gold">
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
      </section>

      <section className="border-b border-gold/20 bg-tile-1 py-4">
        <div className="container-wide">
          <ZoneRibbon dark />
        </div>
      </section>

      <section className="tile tile-parchment">
        <div className="container-wide grid items-center gap-12 lg:grid-cols-[1.05fr_0.95fr]">
          <div>
            <SectionHeading
              eyebrow="Về sự kiện"
              title="Thông tin sự kiện"
              copy={
                event.description ??
                "Một đêm diễn đáng nhớ tại sân vận động Quốc gia Mỹ Đình với sân khấu hoành tráng và sơ đồ chỗ ngồi rõ ràng."
              }
            />

            <div className="mt-8 grid grid-cols-2 gap-3">
              {[
                [
                  "Mở cổng",
                  event.doors_open_at
                    ? formatDateTime(event.doors_open_at)
                    : "Trước giờ diễn",
                ],
                ["Thời lượng", duration],
                ["Độ tuổi", ageLimit],
                ["Ban tổ chức", event.organizer ?? "BTC Mỹ Đình"],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="rounded-card border border-hairline bg-white p-5"
                >
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8A6500]">
                    {label}
                  </p>
                  <p className="mt-2 text-sm font-semibold leading-[1.45] text-ink">
                    {value}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-9 flex flex-wrap gap-3">
              <Link href={`/queue?event=${event.id}`} className={primaryPill}>
                Chọn chỗ ngay
                <ArrowIcon />
              </Link>
              <Link
                href="#so-do"
                className="focus-ring inline-flex min-h-11 items-center gap-2 text-[16px] font-semibold text-action underline-offset-4 hover:underline"
              >
                Xem sơ đồ sân
                <ArrowIcon />
              </Link>
            </div>
          </div>

          <div className="relative">
            <div className="rounded-card border border-gold/30 bg-white p-2">
              <TicketArt
                eventName={event.name}
                venue={event.venue}
                startsAt={event.starts_at}
              />
            </div>
            <BrandSeal className="absolute -bottom-6 -left-6 hidden border-gold/60 bg-tile-1 sm:flex" />
          </div>
        </div>
      </section>

      {lineup.length > 0 && (
        <section id="nghe-si" className="tile tile-ivory scroll-mt-24">
          <div className="container-wide">
            <SectionHeading
              eyebrow="Lineup"
              title="Nghệ sĩ & khách mời."
              copy="Đội hình dự kiến · Ảnh minh họa."
            />
            <div className="mt-9 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {lineup.map((artist, index) => {
                const accent = zoneAccent(
                  ["A", "B", "C", "D"][index % 4] ?? "A",
                );
                return (
                  <article
                    key={`${artist.name ?? "artist"}-${index}`}
                    className="group overflow-hidden rounded-card border border-hairline bg-white transition-all duration-300 hover:-translate-y-1 hover:border-[#C99700]"
                  >
                    <div className="relative aspect-[4/3] bg-tile-2">
                      <Image
                        src={artist.image ?? poster}
                        alt={artist.name ?? "Nghệ sĩ"}
                        fill
                        sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
                        className="object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                      />
                      <span
                        className="absolute left-4 top-4 rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em]"
                        style={{
                          backgroundColor: accent,
                          color: accentInk(accent),
                        }}
                      >
                        {artist.role ?? "Khách mời"}
                      </span>
                    </div>
                    <div className="p-5">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8A6500]">
                        {String(index + 1).padStart(2, "0")}
                      </p>
                      <h3 className="mt-2 text-[20px] font-semibold leading-tight text-ink">
                        {artist.name ?? "Đang cập nhật"}
                      </h3>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {gallery.length > 0 && (
        <section id="thu-vien" className="tile tile-royal scroll-mt-24">
          <div className="container-wide">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <SectionHeading
                eyebrow="Thư viện"
                title="Không khí tại Mỹ Đình."
                dark
              />
              <p className="text-sm text-cream/60">
                Ảnh minh họa · {gallery.length} ảnh
              </p>
            </div>
            <div className="mt-9 grid grid-cols-2 gap-3 lg:grid-cols-4">
              {gallery.map((image, index) => (
                <div
                  key={`${image.url ?? "gallery"}-${index}`}
                  className="relative aspect-square overflow-hidden rounded-card border border-gold/25 bg-tile-2"
                >
                  <Image
                    src={image.url ?? poster}
                    alt={image.alt ?? event.name}
                    fill
                    sizes="(min-width: 1024px) 25vw, 50vw"
                    className="object-cover transition-transform duration-700 hover:scale-[1.04]"
                  />
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <section id="hang-ve" className="tile tile-light scroll-mt-24">
        <div className="container-wide">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <SectionHeading
              eyebrow="Hạng vé"
              title="Chọn chỗ của bạn."
              copy={`${event.zones.length} khu vé · ${totalAvailable.toLocaleString(
                "vi-VN",
              )} chỗ còn lại · từ ${statPrice}`}
            />
            <p className="rounded-full border border-hairline bg-cream px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#3B4A5A]">
              Mỗi email tối đa 4 vé
            </p>
          </div>

          <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {event.zones.map((zone) => {
              const soldOut = zone.available === 0;
              const accent = zoneAccent(zone.code);
              return (
                <Link
                  key={zone.id}
                  href={
                    saleOpen ? `/queue?event=${event.id}` : "#hang-ve"
                  }
                  aria-disabled={soldOut}
                  style={{
                    borderTopColor: accent,
                    backgroundColor: withAlpha(accent, "08"),
                  }}
                  className={`group relative flex min-h-[230px] flex-col justify-between rounded-card border border-hairline border-t-4 p-6 transition-all duration-300 ${
                    soldOut
                      ? "cursor-not-allowed opacity-55"
                      : "hover:-translate-y-1 hover:border-[#C99700]"
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <span
                        className="flex h-11 w-11 items-center justify-center rounded-full text-[13px] font-bold"
                        style={{
                          backgroundColor: accent,
                          color: accentInk(accent),
                        }}
                      >
                        {zone.code}
                      </span>
                      <span className="fine-print text-[#5F6B76]">
                        {zone.kind === "seated" ? "Ghế ngồi" : "Vé đứng"}
                      </span>
                    </div>
                    <h3 className="mt-4 text-[22px] font-semibold leading-[1.15] tracking-[-0.02em] text-ink">
                      {zone.name}
                    </h3>
                    <p className="mt-2 text-sm text-ink-soft">
                      còn {zone.available.toLocaleString("vi-VN")} chỗ
                    </p>
                  </div>
                  <div className="mt-6 flex items-end justify-between gap-3 border-t border-hairline pt-4">
                    <p className="text-[19px] font-semibold text-ink">
                      {formatMoney(zone.price)}
                    </p>
                    <span
                      className={`inline-flex items-center gap-1.5 text-[15px] font-semibold ${
                        soldOut
                          ? "text-[#5F6B76]"
                          : "text-action group-hover:underline"
                      }`}
                    >
                      {soldOut ? "Hết vé" : "Chọn"}
                      {!soldOut && <ArrowIcon className="h-4 w-4" />}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <section className="tile tile-parchment">
        <div className="container-wide grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:items-center">
          <div>
            <p className="eyebrow text-action">Minh bạch</p>
            <h2 className="display-lg mt-4">
              Chống đầu cơ.
              <br />
              Bảo vệ người mua thật.
            </h2>
            <span
              aria-hidden="true"
              className="mt-5 block h-px w-14 bg-[#C99700]/70"
            />
            <p className="mt-5 max-w-[520px] text-[17px] leading-[1.6] text-ink-soft">
              Mỗi vé gắn với một email, một chỗ và một lần quét tại cổng. Hệ
              thống ghi nhận quét trùng để ban tổ chức xử lý kịp thời.
            </p>
            <Link
              href="/anti-speculation"
              className="focus-ring mt-6 inline-flex min-h-11 items-center gap-2 text-[16px] font-semibold text-action underline-offset-4 hover:underline"
            >
              Xem chính sách chống đầu cơ
              <ArrowIcon />
            </Link>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {[
              ["Tối đa 4 vé/email", "Tính cả vé đang giữ và đã mua."],
              ["OTP + hàng chờ", "Giảm mua gom bằng script."],
              ["QR một lần", "Quét lại sẽ bị từ chối."],
              ["Không chuyển nhượng", "Vé không bán lại trên hệ thống."],
              ["Cảnh báo quét trùng", "BTC thấy lượt quét lặp theo sự kiện."],
              ["Kiểm tra tại cổng", "Nhân viên đối chiếu khi có nghi vấn."],
            ].map(([title, copy], index) => (
              <div
                key={title}
                className="rounded-card border border-hairline border-t-4 bg-white p-5"
                style={{
                  borderTopColor: zoneAccent(
                    ["A", "B", "C", "D", "VIP", "GA"][index] ?? "A",
                  ),
                }}
              >
                <p className="text-sm font-semibold text-ink">{title}</p>
                <p className="mt-2 text-sm leading-[1.55] text-ink-soft">
                  {copy}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section
        id="so-do"
        className="relative isolate tile tile-dark overflow-hidden scroll-mt-24"
      >
        <Image
          src="/images/my-dinh-stands.jpg"
          alt="Khán đài sân vận động Quốc gia Mỹ Đình"
          fill
          sizes="100vw"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#07121C]/95 via-[#0B1B2B]/80 to-[#1E3A5F]/20" />

        <div className="relative container-wide grid items-center gap-10 lg:grid-cols-[0.85fr_1.15fr]">
          <div>
            <p className="eyebrow text-gold">Sơ đồ sân</p>
            <h2 className="display-lg mt-4 text-white">
              Chọn đúng khu.
              <br />
              Chọn đúng chỗ.
            </h2>
            <span
              aria-hidden="true"
              className="mt-5 block h-px w-14 bg-gold/70"
            />
            <p className="mt-5 max-w-[520px] text-[17px] leading-[1.55] text-cream/75">
              Sơ đồ 3D giúp bạn hình dung vị trí khán đài trước khi chọn ghế chi
              tiết. Mỗi khu có lối đi riêng và được soát vé tại cổng.
            </p>

            <ul className="mt-6 space-y-3 text-sm text-cream/75">
              {[
                "Giữ chỗ 10 phút để thanh toán.",
                "Mỗi chỗ chỉ thuộc về một người.",
                "Vé QR gửi về email sau khi thanh toán.",
              ].map((item) => (
                <li key={item} className="flex items-start gap-3">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <StadiumMap3D event={event} preview saleOpen={saleOpen} />
        </div>
      </section>

      {(faq.length > 0 || event.terms) && (
        <section id="hoi-dap" className="tile tile-light scroll-mt-24">
          <div className="container-wide grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:items-start">
            <div>
              <SectionHeading
                eyebrow="Hỏi đáp"
                title="Trước khi đến sân."
                copy="Những câu hỏi thường gặp về vé, giờ mở cổng và quy định tại sân."
              />
              {event.organizer && (
                <div className="mt-7 rounded-card border border-gold/30 bg-tile-1 p-6 text-cream">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gold">
                    Ban tổ chức
                  </p>
                  <p className="mt-3 text-sm font-semibold text-white">
                    {event.organizer}
                  </p>
                  <p className="mt-2 text-sm leading-[1.6] text-cream/60">
                    Đồng hành cùng Vé Mỹ Đình trong suốt đêm diễn.
                  </p>
                </div>
              )}
            </div>

            <div className="rounded-card border border-hairline bg-white p-6 sm:p-8">
              <div className="divide-y divide-hairline">
                {faq.map((item, index) => (
                  <details
                    key={`${item.question ?? "faq"}-${index}`}
                    className="group py-5"
                  >
                    <summary className="focus-ring flex cursor-pointer list-none items-center justify-between gap-4 rounded text-[16px] font-semibold text-ink [&::-webkit-details-marker]:hidden">
                      <span>{item.question ?? "Đang cập nhật"}</span>
                      <span
                        aria-hidden="true"
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-gold/50 text-[18px] font-normal leading-none text-[#8A6500] transition-transform duration-200 group-open:rotate-45"
                      >
                        +
                      </span>
                    </summary>
                    <p className="mt-3 pr-8 text-sm leading-[1.65] text-ink-soft">
                      {item.answer ?? ""}
                    </p>
                  </details>
                ))}
              </div>
              {event.terms && (
                <p className="mt-4 border-t border-hairline pt-4 text-xs leading-[1.6] text-[#5F6B76]">
                  {event.terms}
                </p>
              )}
            </div>
          </div>
        </section>
      )}

      <section className="relative isolate tile tile-royal overflow-hidden">
        <span
          aria-hidden="true"
          className="watermark absolute left-1/2 top-1/2 hidden -translate-x-1/2 -translate-y-1/2 text-[180px] lg:block"
        >
          Mỹ Đình
        </span>
        <div className="relative container-text text-center">
          <p className="eyebrow text-gold">Sẵn sàng chưa?</p>
          <h2 className="hero-display mx-auto mt-4 max-w-[900px] text-white">
            Chọn chỗ của bạn ngay.
          </h2>
          <p className="mx-auto mt-5 max-w-[640px] text-[17px] leading-[1.6] text-cream/75">
            Vé chỉ được quét một lần tại cổng. Nếu cần hỗ trợ, nhân viên luôn có
            mặt để giúp bạn.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href={saleOpen ? `/queue?event=${event.id}` : "#hang-ve"}
              className={primaryPill}
            >
              {saleOpen ? "Bắt đầu mua vé" : "Xem hạng vé"}
              <ArrowIcon />
            </Link>
            <Link href="/my-tickets" className={ghostPillDark}>
              Tra cứu vé
            </Link>
          </div>
          <p className="mx-auto mt-10 max-w-[560px] text-xs leading-[1.5] text-cream/60">
            Giá vé hiển thị là giá cuối cùng. Vui lòng kiểm tra kỹ sự kiện, ngày
            diễn và hạng vé trước khi thanh toán.
          </p>
        </div>
      </section>
    </>
  );
}
