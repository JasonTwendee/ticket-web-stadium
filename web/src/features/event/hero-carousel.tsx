"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";

const BASE_SLIDES = [
  {
    src: "/images/my-dinh-hero.jpg",
    alt: "Sân vận động Quốc gia Mỹ Đình về đêm",
  },
  {
    src: "/images/concert-crowd.jpg",
    alt: "Sân khấu concert với ánh sáng rực rỡ và khán giả",
  },
  {
    src: "/images/my-dinh-stands.jpg",
    alt: "Khán đài sân vận động Quốc gia Mỹ Đình",
  },
];

export function HeroCarousel({
  poster,
  posterAlt,
}: {
  poster?: string | null;
  posterAlt?: string;
}) {
  const [index, setIndex] = useState(0);

  const slides = useMemo(() => {
    if (!poster) return BASE_SLIDES;
    return [
      { src: poster, alt: posterAlt ?? "Ảnh sự kiện" },
      ...BASE_SLIDES.filter((slide) => slide.src !== poster),
    ];
  }, [poster, posterAlt]);

  useEffect(() => {
    setIndex(0);
  }, [slides.length]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (media.matches) return;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % slides.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [slides.length]);

  return (
    <div aria-hidden="true" className="absolute inset-0 overflow-hidden bg-black">
      {slides.map((slide, position) => (
        <Image
          key={slide.src}
          src={slide.src}
          alt={slide.alt}
          fill
          priority={position === 0}
          sizes="100vw"
          className={`object-cover transition-opacity duration-[1400ms] ease-out ${
            position === index
              ? "animate-kenburns opacity-100"
              : "opacity-0"
          }`}
        />
      ))}
      <div className="absolute bottom-5 left-1/2 flex -translate-x-1/2 items-center gap-2">
        {slides.map((slide, position) => (
          <span
            key={slide.src}
            className={`h-1.5 rounded-full transition-all duration-500 ${
              position === index ? "w-8 bg-gold" : "w-1.5 bg-white/40"
            }`}
          />
        ))}
      </div>
    </div>
  );
}
