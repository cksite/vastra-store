"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { ChevronLeft, ChevronRight, ArrowRight } from "lucide-react";

const SLIDES = [
  {
    id: 1,
    badge: "END OF REASON SALE • LIVE NOW",
    headline: "50–70% OFF",
    subheadline: "Curated Western & Casual Fashion for Every Wardrobe",
    ctaLabel: "Shop Now",
    ctaHref: "/products",
    couponHint: "Use code WELCOME10 for extra 10% OFF",
    image:
      "https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=1600&q=80",
    overlay: "from-[#282C3F]/85 via-[#282C3F]/50 to-transparent",
  },
  {
    id: 2,
    badge: "FESTIVE & WEDDING EDIT",
    headline: "THE ETHNIC ROYALTY",
    subheadline: "Handpicked Banarasi Sarees & Zari Embroidered Kurta Sets",
    ctaLabel: "Explore Ethnic",
    ctaHref: "/products?category=Ethnic",
    couponHint: "Use code FESTIVE15 on orders ₹1,999+",
    image:
      "https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=1600&q=80",
    overlay: "from-[#4A0E2E]/85 via-[#4A0E2E]/45 to-transparent",
  },
  {
    id: 3,
    badge: "SNEAKER & STREET DROP",
    headline: "STEP UP YOUR GAME",
    subheadline: "Trending Sneakers & Athleisure from Nike, Puma & HRX",
    ctaLabel: "Shop Footwear",
    ctaHref: "/products?category=Footwear",
    couponHint: "Flat ₹200 OFF with code FLAT200",
    image:
      "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=1600&q=80",
    overlay: "from-[#1A1D2B]/85 via-[#1A1D2B]/45 to-transparent",
  },
];

export default function HeroSlider() {
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrent((prev) => (prev + 1) % SLIDES.length);
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  const prevSlide = () =>
    setCurrent((prev) => (prev - 1 + SLIDES.length) % SLIDES.length);
  const nextSlide = () => setCurrent((prev) => (prev + 1) % SLIDES.length);

  return (
    <section className="relative w-full overflow-hidden bg-[#282C3F]">
      <div className="relative h-[360px] sm:h-[430px] lg:h-[500px] w-full">
        {SLIDES.map((slide, index) => (
          <div
            key={slide.id}
            className={`absolute inset-0 transition-opacity duration-700 ${
              index === current
                ? "opacity-100 pointer-events-auto z-10"
                : "opacity-0 pointer-events-none z-0"
            }`}
          >
            <Image
              src={slide.image}
              alt={slide.headline}
              fill
              priority={index === 0}
              sizes="100vw"
              className="object-cover object-center"
            />
            <div
              className={`absolute inset-0 bg-gradient-to-r ${slide.overlay}`}
            />

            <div className="relative h-full max-w-[1360px] mx-auto px-6 lg:px-12 flex flex-col justify-center">
              <div className="max-w-xl text-white">
                <span className="inline-block bg-[#FF3F6C] text-white text-[11px] sm:text-xs font-extrabold tracking-widest uppercase px-3 py-1 rounded-xs mb-4">
                  {slide.badge}
                </span>
                <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-tight">
                  {slide.headline}
                </h1>
                <p className="text-sm sm:text-lg text-gray-100 mt-3 font-medium">
                  {slide.subheadline}
                </p>

                <div className="mt-6 flex flex-wrap items-center gap-4">
                  <Link
                    href={slide.ctaHref}
                    className="inline-flex items-center gap-2 bg-[#FF3F6C] hover:bg-[#e6325d] text-white font-bold uppercase tracking-wider text-xs sm:text-sm px-6 py-3.5 rounded-xs shadow-lg transition-all"
                  >
                    {slide.ctaLabel}
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <span className="text-xs sm:text-sm bg-white/15 backdrop-blur-xs border border-white/25 px-3.5 py-2 rounded-xs font-semibold">
                    {slide.couponHint}
                  </span>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Prev / Next Controls */}
      <button
        type="button"
        onClick={prevSlide}
        aria-label="Previous slide"
        className="hidden sm:flex absolute left-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-white/85 hover:bg-white text-[#282C3F] items-center justify-center shadow-md transition-all"
      >
        <ChevronLeft className="w-5 h-5" />
      </button>
      <button
        type="button"
        onClick={nextSlide}
        aria-label="Next slide"
        className="hidden sm:flex absolute right-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-white/85 hover:bg-white text-[#282C3F] items-center justify-center shadow-md transition-all"
      >
        <ChevronRight className="w-5 h-5" />
      </button>

      {/* Pagination Dots */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2">
        {SLIDES.map((s, idx) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setCurrent(idx)}
            aria-label={`Go to slide ${idx + 1}`}
            className={`h-2 rounded-full transition-all ${
              idx === current ? "w-7 bg-[#FF3F6C]" : "w-2 bg-white/60"
            }`}
          />
        ))}
      </div>
    </section>
  );
}