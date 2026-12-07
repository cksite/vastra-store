import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { Product } from "@/types";
import HeroSlider from "@/components/HeroSlider";
import DealsStrip from "@/components/DealsStrip";
import CategoryGrid from "@/components/CategoryGrid";
import ProductCard from "@/components/ProductCard";

export const revalidate = 60;

export default async function HomePage() {
  const supabase = await createServerSupabaseClient();

  const { data: products } = await supabase
    .from("products")
    .select("*")
    .order("created_at", { ascending: false });

  const allProducts = (products as Product[]) || [];
  const dealsOfTheDay = allProducts.filter((p) => p.is_deal_of_day);
  const trendingProducts = allProducts.filter((p) => p.is_trending);

  return (
    <div className="pb-8">
      {/* 1. Auto-Playing Hero Slider */}
      <HeroSlider />

      {/* 2. Promo Strip */}
      <div className="bg-[#282C3F] text-white text-center py-2.5 px-4 text-xs sm:text-sm font-semibold tracking-wide">
        <span className="inline-flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#FF3F6C]" />
          FREE DELIVERY ON ORDERS ABOVE ₹999 &nbsp;|&nbsp; USE CODE{" "}
          <span className="text-[#FF3F6C] font-extrabold">WELCOME10</span> FOR
          EXTRA 10% OFF
        </span>
      </div>

      {/* 3. Deals of the Day Strip with Live Countdown */}
      <DealsStrip products={dealsOfTheDay} />

      {/* 4. Shop by Category Grid */}
      <CategoryGrid />

      {/* 5. Trending Now Product Grid */}
      <section className="max-w-[1360px] mx-auto px-4 lg:px-8 mt-16">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold uppercase tracking-wider text-[#282C3F]">
              Trending Now
            </h2>
            <p className="text-xs sm:text-sm text-[#535766] mt-1">
              Most wishlisted styles across India this week
            </p>
          </div>
          <Link
            href="/products"
            className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold uppercase tracking-wide text-[#FF3F6C] hover:underline shrink-0"
          >
            Explore All <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {trendingProducts.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {trendingProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <div className="p-10 text-center border border-dashed border-gray-300 rounded-sm text-sm text-gray-500">
            No products found. Verify your `.env.local` keys and ensure the
            Phase 1 seed SQL ran in Supabase.
          </div>
        )}
      </section>
    </div>
  );
}