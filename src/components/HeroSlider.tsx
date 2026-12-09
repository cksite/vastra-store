"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { ChevronLeft, ChevronRight, ArrowRight } from "lucide-react";
import { Banner } from "@/types";

const FALLBACK_BANNERS: Banner[] = [
  {
    id: "fallback-1",
    badge: "END OF REASON SALE • LIVE NOW",
    headline: "50–70% OFF",
    subheadline: "Curated Western & Casual Fashion for Every Wardrobe",
    cta_label: "Shop Now",
    cta_href: "/products",
    coupon_hint: "Use code WELCOME10 for extra 10% OFF",
    image_url:
      "https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=1600&q=80",
    sort_order: 1,
    is_active: true,
  },
];

const OVERLAY_PALETTE = [
  "from-[#282C3F]/85 via-[#282C3F]/50 to-transparent",
  "from-[#4A0E2E]/85 via-[#4A0E2E]/45 to-transparent",
  "from-[#1A1D2B]/85 via-[#1A1D2B]/45 to-transparent",
];

interface HeroSliderProps {
  banners?: Banner[];
}

export default function HeroSlider({ banners }: HeroSliderProps) {
  const slides = banners && banners.length > 0 ? banners : FALLBACK_BANNERS;
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    if (slides.length <= 1) return;
    const interval = setInterval(() => {
      setCurrent((prev) => (prev + 1) % slides.length);
    }, 5000);
    return () => clearInterval(interval);
  }, [slides.length]);

  const safeIndex = current % slides.length;
  const prevSlide = () =>
    setCurrent((prev) => (prev - 1 + slides.length) % slides.length);
  const nextSlide = () => setCurrent((prev) => (prev + 1) % slides.length);

  return (
    <section className="relative w-full overflow-hidden bg-[#282C3F]">
      <div className="relative h-[360px] sm:h-[430px] lg:h-[500px] w-full">
        {slides.map((slide, index) => (
          <div
            key={slide.id}
            className={`absolute inset-0 transition-opacity duration-700 ${
              index === safeIndex
                ? "opacity-100 pointer-events-auto z-10"
                : "opacity-0 pointer-events-none z-0"
            }`}
          >
            <Image
              src={slide.image_url}
              alt={slide.headline}
              fill
              priority={index === 0}
              sizes="100vw"
              className="object-cover object-center"
            />
            <div
              className={`absolute inset-0 bg-gradient-to-r ${
                OVERLAY_PALETTE[index % OVERLAY_PALETTE.length]
              }`}
            />

            <div className="relative h-full max-w-[1360px] mx-auto px-6 lg:px-12 flex flex-col justify-center">
              <div className="max-w-xl text-white">
                {slide.badge && (
                  <span className="inline-block bg-[#FF3F6C] text-white text-[11px] sm:text-xs font-extrabold tracking-widest uppercase px-3 py-1 rounded-xs mb-4">
                    {slide.badge}
                  </span>
                )}
                <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-tight">
                  {slide.headline}
                </h1>
                {slide.subheadline && (
                  <p className="text-sm sm:text-lg text-gray-100 mt-3 font-medium">
                    {slide.subheadline}
                  </p>
                )}

                <div className="mt-6 flex flex-wrap items-center gap-4">
                  <Link
                    href={slide.cta_href || "/products"}
                    className="inline-flex items-center gap-2 bg-[#FF3F6C] hover:bg-[#e6325d] text-white font-bold uppercase tracking-wider text-xs sm:text-sm px-6 py-3.5 rounded-xs shadow-lg transition-all"
                  >
                    {slide.cta_label || "Shop Now"}
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  {slide.coupon_hint && (
                    <span className="text-xs sm:text-sm bg-white/15 backdrop-blur-xs border border-white/25 px-3.5 py-2 rounded-xs font-semibold">
                      {slide.coupon_hint}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {slides.length > 1 && (
        <>
          <button
            type="button"
            onClick={prevSlide}
            aria-label="Previous slide"
            className="hidden sm:flex absolute left-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-white/85 hover:bg-white text-[#282C3F] items-center justify-center shadow-md transition-all cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={nextSlide}
            aria-label="Next slide"
            className="hidden sm:flex absolute right-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-white/85 hover:bg-white text-[#282C3F] items-center justify-center shadow-md transition-all cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>

          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2">
            {slides.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setCurrent(idx)}
                aria-label={`Go to slide ${idx + 1}`}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  idx === safeIndex ? "w-7 bg-[#FF3F6C]" : "w-2 bg-white/60"
                }`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}