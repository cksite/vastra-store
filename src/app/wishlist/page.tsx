"use client";

import React, { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { Heart, X, ShoppingBag } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useStore } from "@/context/StoreContext";
import { Product } from "@/types";
import { formatINR } from "@/lib/utils";

export default function WishlistPage() {
  const supabase = useMemo(() => createClient(), []);
  const { wishlistIds, toggleWishlist, addToCart, showToast } = useStore();

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSizes, setSelectedSizes] = useState<Record<string, string>>(
    {}
  );

  useEffect(() => {
    const fetchWishlisted = async () => {
      if (wishlistIds.length === 0) {
        setProducts([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      const { data } = await supabase
        .from("products")
        .select("*")
        .in("id", wishlistIds);

      setProducts((data as Product[]) || []);
      setLoading(false);
    };

    fetchWishlisted();
  }, [wishlistIds, supabase]);

  const handleMoveToBag = async (product: Product) => {
    const availableSizes = Object.entries(product.sizes || {})
      .filter(([, qty]) => qty > 0)
      .map(([sz]) => sz);

    const chosenSize = selectedSizes[product.id] || availableSizes[0];
    if (!chosenSize) {
      showToast("This item is currently out of stock", "error");
      return;
    }

    await addToCart(product, chosenSize, 1);
    await toggleWishlist(product);
  };

  if (loading) {
    return (
      <div className="max-w-[1360px] mx-auto px-4 py-20 text-center text-sm text-gray-500">
        Loading your wishlist...
      </div>
    );
  }

  return (
    <div className="max-w-[1360px] mx-auto px-4 lg:px-8 py-8">
      <div className="mb-6 flex items-baseline gap-2">
        <h1 className="text-xl font-extrabold text-[#282C3F]">My Wishlist</h1>
        <span className="text-sm text-[#535766]">
          {products.length} {products.length === 1 ? "item" : "items"}
        </span>
      </div>

      {products.length === 0 ? (
        <div className="py-20 text-center border border-dashed border-gray-300 rounded-sm max-w-lg mx-auto">
          <Heart className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <h2 className="text-lg font-extrabold text-[#282C3F]">
            Your Wishlist is Empty
          </h2>
          <p className="text-sm text-[#535766] mt-1 px-4">
            Tap the heart icon on any style you love to save it here for later.
          </p>
          <Link
            href="/products"
            className="inline-block mt-6 px-7 py-3 bg-[#FF3F6C] hover:bg-[#e6325d] text-white text-xs font-extrabold uppercase tracking-wider rounded-xs"
          >
            Continue Shopping
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-5">
          {products.map((product) => {
            const availableSizes = Object.entries(product.sizes || {})
              .filter(([, qty]) => qty > 0)
              .map(([sz]) => sz);

            const currentSize =
              selectedSizes[product.id] || availableSizes[0] || "";

            return (
              <div
                key={product.id}
                className="border border-gray-200 rounded-sm overflow-hidden flex flex-col bg-white"
              >
                <div className="relative aspect-[3/4] bg-[#F5F5F6]">
                  <Link href={`/products/${product.slug}`}>
                    <Image
                      src={product.images[0]}
                      alt={product.title}
                      fill
                      sizes="(max-width: 640px) 50vw, 25vw"
                      className="object-cover"
                    />
                  </Link>
                  <button
                    type="button"
                    onClick={() => toggleWishlist(product)}
                    aria-label="Remove from wishlist"
                    className="absolute top-2 right-2 w-7 h-7 rounded-full bg-white/90 hover:bg-white shadow-sm flex items-center justify-center text-[#535766] hover:text-red-600 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-3 flex-1 flex flex-col">
                  <Link href={`/products/${product.slug}`}>
                    <p className="text-xs font-bold text-[#282C3F] truncate">
                      {product.brand}
                    </p>
                    <p className="text-xs text-[#535766] truncate mt-0.5">
                      {product.title}
                    </p>
                  </Link>

                  <div className="flex items-baseline flex-wrap gap-1.5 mt-2">
                    <span className="text-sm font-extrabold text-[#282C3F]">
                      {formatINR(product.price)}
                    </span>
                    {product.mrp > product.price && (
                      <>
                        <span className="text-xs text-[#7E818C] line-through">
                          {formatINR(product.mrp)}
                        </span>
                        <span className="text-[11px] font-bold text-[#FF905A]">
                          ({product.discount_percent}% OFF)
                        </span>
                      </>
                    )}
                  </div>

                  {/* Quick Size Selector */}
                  {availableSizes.length > 0 && (
                    <div className="mt-3 flex items-center gap-1.5 text-xs">
                      <span className="text-[#7E818C]">Size:</span>
                      <select
                        value={currentSize}
                        onChange={(e) =>
                          setSelectedSizes((prev) => ({
                            ...prev,
                            [product.id]: e.target.value,
                          }))
                        }
                        className="border border-gray-300 rounded-xs px-1.5 py-0.5 text-xs font-bold text-[#282C3F] bg-white outline-none"
                      >
                        {availableSizes.map((sz) => (
                          <option key={sz} value={sz}>
                            {sz}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleMoveToBag(product)}
                  className="w-full py-2.5 border-t border-gray-200 text-xs font-extrabold uppercase tracking-wider text-[#FF3F6C] hover:bg-[#FFF0F4] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <ShoppingBag className="w-3.5 h-3.5" /> Move to Bag
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}