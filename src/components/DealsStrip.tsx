"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Clock, ArrowRight } from "lucide-react";
import { Product } from "@/types";
import ProductCard from "@/components/ProductCard";

interface DealsStripProps {
  products: Product[];
}

export default function DealsStrip({ products }: DealsStripProps) {
  const [timeLeft, setTimeLeft] = useState({
    hours: "00",
    minutes: "00",
    seconds: "00",
  });

  useEffect(() => {
    const updateTimer = () => {
      const now = new Date();
      const midnight = new Date(now);
      midnight.setHours(23, 59, 59, 999);
      const diff = Math.max(0, midnight.getTime() - now.getTime());

      const h = Math.floor(diff / (1000 * 60 * 60));
      const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const s = Math.floor((diff % (1000 * 60)) / 1000);

      setTimeLeft({
        hours: String(h).padStart(2, "0"),
        minutes: String(m).padStart(2, "0"),
        seconds: String(s).padStart(2, "0"),
      });
    };

    updateTimer();
    const timer = setInterval(updateTimer, 1000);
    return () => clearInterval(timer);
  }, []);

  if (products.length === 0) return null;

  return (
    <section className="max-w-[1360px] mx-auto px-4 lg:px-8 mt-12">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="flex flex-wrap items-center gap-3 sm:gap-5">
          <h2 className="text-xl sm:text-2xl font-extrabold uppercase tracking-wider text-[#282C3F]">
            Deals of the Day
          </h2>
          <div className="inline-flex items-center gap-1.5 bg-[#FFF0F4] border border-[#FFD1DC] text-[#FF3F6C] px-3 py-1.5 rounded-sm text-xs sm:text-sm font-extrabold">
            <Clock className="w-4 h-4" />
            <span>
              Ends in {timeLeft.hours}h : {timeLeft.minutes}m :{" "}
              {timeLeft.seconds}s
            </span>
          </div>
        </div>

        <Link
          href="/products?sort=discount"
          className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold uppercase tracking-wide text-[#FF3F6C] hover:underline"
        >
          View All Deals <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      {/* Horizontal Scroll Strip */}
      <div className="flex gap-4 overflow-x-auto no-scrollbar pb-4 snap-x snap-mandatory">
        {products.map((product) => (
          <div
            key={product.id}
            className="w-[210px] sm:w-[240px] shrink-0 snap-start border border-gray-100 rounded-sm"
          >
            <ProductCard product={product} />
          </div>
        ))}
      </div>
    </section>
  );
}