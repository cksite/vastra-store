"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Heart, Star } from "lucide-react";
import { Product } from "@/types";
import { useStore } from "@/context/StoreContext";
import { formatINR, formatRatingCount } from "@/lib/utils";

interface ProductCardProps {
  product: Product;
}

export default function ProductCard({ product }: ProductCardProps) {
  const { toggleWishlist, isInWishlist } = useStore();
  const [hovered, setHovered] = useState(false);

  const wishlisted = isInWishlist(product.id);
  const primaryImage = product.images[0];
  const secondaryImage = product.images[1] || product.images[0];

  const totalStock = Object.values(product.sizes || {}).reduce(
    (sum, qty) => sum + (Number(qty) || 0),
    0
  );
  const isOutOfStock = totalStock <= 0;

  const handleWishlistClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    await toggleWishlist(product);
  };

  return (
    <Link
      href={`/products/${product.slug}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="group block bg-white rounded-sm overflow-hidden transition-shadow duration-300 hover:shadow-[0_6px_20px_rgba(40,44,63,0.12)]"
    >
      <div className="relative aspect-[3/4] w-full bg-[#F5F5F6] overflow-hidden">
        <Image
          src={primaryImage}
          alt={`${product.brand} ${product.title}`}
          fill
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          className={`object-cover transition-opacity duration-500 ${
            isOutOfStock ? "opacity-60 grayscale-[35%]" : ""
          } ${
            hovered && secondaryImage !== primaryImage
              ? "opacity-0"
              : "opacity-100"
          }`}
        />

        {secondaryImage !== primaryImage && (
          <Image
            src={secondaryImage}
            alt={`${product.brand} ${product.title} alternate view`}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className={`object-cover transition-all duration-500 ${
              isOutOfStock ? "grayscale-[35%]" : ""
            } ${hovered ? "opacity-100 scale-105" : "opacity-0 scale-100"}`}
          />
        )}

        {isOutOfStock && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/25 z-10">
            <span className="bg-[#282C3F]/95 text-white text-[11px] font-extrabold uppercase tracking-widest px-3.5 py-1.5 rounded-xs shadow-md">
              Out of Stock
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={handleWishlistClick}
          aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
          className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-white/90 hover:bg-white shadow-sm flex items-center justify-center transition-transform active:scale-90 z-20"
        >
          <Heart
            className={`w-4 h-4 transition-colors ${
              wishlisted
                ? "fill-[#FF3F6C] text-[#FF3F6C]"
                : "text-[#282C3F] hover:text-[#FF3F6C]"
            }`}
          />
        </button>

        <div className="absolute bottom-2.5 left-2.5 bg-white/90 backdrop-blur-xs px-2 py-0.5 rounded-xs flex items-center gap-1 text-[11px] font-bold text-[#282C3F] shadow-xs z-20">
          <span>{Number(product.rating).toFixed(1)}</span>
          <Star className="w-3 h-3 fill-[#14958F] text-[#14958F]" />
          <span className="text-gray-300">|</span>
          <span className="font-semibold text-[#535766]">
            {formatRatingCount(product.rating_count)}
          </span>
        </div>
      </div>

      <div className="p-3">
        <h3 className="text-sm font-bold text-[#282C3F] truncate">
          {product.brand}
        </h3>
        <p className="text-xs text-[#535766] truncate mt-0.5">
          {product.title}
        </p>

        <div className="flex items-baseline flex-wrap gap-1.5 mt-2">
          <span className="text-sm font-extrabold text-[#282C3F]">
            {formatINR(product.price)}
          </span>
          {product.mrp > product.price && (
            <>
              <span className="text-xs text-[#7E818C] line-through">
                {formatINR(product.mrp)}
              </span>
              <span className="text-xs font-bold text-[#FF905A]">
                ({product.discount_percent}% OFF)
              </span>
            </>
          )}
        </div>
      </div>
    </Link>
  );
}