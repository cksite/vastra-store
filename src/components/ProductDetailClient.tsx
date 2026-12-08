"use client";

import React, { useState, useMemo, useRef, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Heart,
  ShoppingBag,
  Star,
  Truck,
  CheckCircle2,
  Ruler,
  X,
  ZoomIn,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  ShieldCheck,
  RotateCcw,
  Minus,
  Plus,
  Share2,
  Copy,
  Check,
  MessageCircle,
} from "lucide-react";
import { Product, Review } from "@/types";
import { useStore } from "@/context/StoreContext";
import { createClient } from "@/lib/supabase/client";
import { formatINR, formatRatingCount, STORE_NAME } from "@/lib/utils";
import ProductCard from "@/components/ProductCard";

interface ProductDetailClientProps {
  product: Product;
  initialReviews: Review[];
  similarProducts: Product[];
}

const SIZE_ORDER = ["S", "M", "L", "XL", "XXL"];

const APPAREL_SIZE_CHART = [
  { size: "S", chest: "38", waist: "32", length: "27" },
  { size: "M", chest: "40", waist: "34", length: "28" },
  { size: "L", chest: "42", waist: "36", length: "29" },
  { size: "XL", chest: "44", waist: "38", length: "30" },
  { size: "XXL", chest: "46", waist: "40", length: "31" },
];

const FOOTWEAR_SIZE_CHART = [
  { size: "S", uk: "UK 6", eu: "40", cm: "25.0 cm" },
  { size: "M", uk: "UK 7", eu: "41", cm: "25.8 cm" },
  { size: "L", uk: "UK 8", eu: "42", cm: "26.6 cm" },
  { size: "XL", uk: "UK 9", eu: "43", cm: "27.5 cm" },
  { size: "XXL", uk: "UK 10", eu: "44", cm: "28.3 cm" },
];

export default function ProductDetailClient({
  product,
  initialReviews,
  similarProducts,
}: ProductDetailClientProps) {
  const supabase = useMemo(() => createClient(), []);
  const { user, profile, addToCart, toggleWishlist, isInWishlist, showToast } =
    useStore();

  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);

  const [selectedSize, setSelectedSize] = useState<string>("");
  const [quantity, setQuantity] = useState<number>(1);
  const [sizeError, setSizeError] = useState(false);
  const [addedToBag, setAddedToBag] = useState(false);
  const [sizeChartOpen, setSizeChartOpen] = useState(false);

  // Share menu state
  const [shareMenuOpen, setShareMenuOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [supportsNativeShare, setSupportsNativeShare] = useState(false);
  const shareRef = useRef<HTMLDivElement>(null);

  const [pincode, setPincode] = useState("");
  const [checkingPincode, setCheckingPincode] = useState(false);
  const [pincodeResult, setPincodeResult] = useState<{
    valid: boolean;
    message: string;
    deliveryDate?: string;
    codAvailable?: boolean;
  } | null>(null);

  const [openAccordion, setOpenAccordion] = useState<string>("details");

  const [reviews, setReviews] = useState<Review[]>(initialReviews);
  const [reviewRating, setReviewRating] = useState<number>(5);
  const [reviewComment, setReviewComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  const wishlisted = isInWishlist(product.id);

  useEffect(() => {
    setSupportsNativeShare(typeof navigator !== "undefined" && !!navigator.share);
    const handleOutsideClick = (e: MouseEvent) => {
      if (shareRef.current && !shareRef.current.contains(e.target as Node)) {
        setShareMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const getShareMessage = () => {
    const discountPart =
      product.discount_percent > 0 ? ` (${product.discount_percent}% OFF)` : "";
    return `Check out ${product.brand} ${product.title} for ${formatINR(
      product.price
    )}${discountPart} on ${STORE_NAME}!`;
  };

  const handleShareWhatsApp = () => {
    const url = window.location.href;
    const text = `${getShareMessage()}\n${url}`;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer"
    );
    setShareMenuOpen(false);
  };

  const handleCopyLink = async () => {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      showToast("Product link copied! Paste it anywhere to share.");
      setTimeout(() => {
        setCopiedLink(false);
        setShareMenuOpen(false);
      }, 1400);
    } catch {
      showToast("Could not copy link. Copy it from the address bar.", "error");
    }
  };

  const handleNativeShare = async () => {
    if (!navigator.share) return;
    try {
      await navigator.share({
        title: `${product.brand} ${product.title}`,
        text: getShareMessage(),
        url: window.location.href,
      });
      setShareMenuOpen(false);
    } catch {
      // User dismissed share sheet
    }
  };

  const orderedSizes = useMemo(() => {
    const keys = Object.keys(product.sizes || {});
    return SIZE_ORDER.filter((s) => keys.includes(s)).concat(
      keys.filter((k) => !SIZE_ORDER.includes(k))
    );
  }, [product.sizes]);

  const totalStock = useMemo(() => {
    return Object.values(product.sizes || {}).reduce(
      (sum, qty) => sum + (Number(qty) || 0),
      0
    );
  }, [product.sizes]);

  const isCompletelyOutOfStock = totalStock <= 0;

  const selectedSizeStock = selectedSize
    ? Number(product.sizes[selectedSize]) || 0
    : 0;
  const maxAllowedQty = selectedSize
    ? Math.max(1, Math.min(10, selectedSizeStock))
    : 10;

  const handleSizeSelect = (sz: string) => {
    const stock = Number(product.sizes[sz]) || 0;
    setSelectedSize(sz);
    setQuantity((prev) => Math.max(1, Math.min(prev, Math.min(10, stock))));
    setSizeError(false);
    setAddedToBag(false);
  };

  const handleDecreaseQty = () => {
    setQuantity((prev) => Math.max(1, prev - 1));
    setAddedToBag(false);
  };

  const handleIncreaseQty = () => {
    setQuantity((prev) => Math.min(maxAllowedQty, prev + 1));
    setAddedToBag(false);
  };

  const handleAddToBag = async () => {
    if (isCompletelyOutOfStock) {
      showToast("This product is currently out of stock", "error");
      return;
    }
    if (!selectedSize) {
      setSizeError(true);
      showToast("Please select a size first", "error");
      return;
    }
    if (selectedSizeStock <= 0) {
      showToast(`Size ${selectedSize} is out of stock`, "error");
      return;
    }
    const safeQty = Math.max(1, Math.min(quantity, maxAllowedQty));
    setSizeError(false);
    await addToCart(product, selectedSize, safeQty);
    setAddedToBag(true);
  };

  const handlePincodeCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = pincode.trim();
    if (!/^[1-9][0-9]{5}$/.test(cleaned)) {
      setPincodeResult({
        valid: false,
        message: "Please enter a valid 6-digit Indian pincode (e.g., 700001).",
      });
      return;
    }

    setCheckingPincode(true);
    try {
      const res = await fetch(`/api/pincode?pin=${cleaned}`);
      const data = await res.json();

      if (!data.valid) {
        setPincodeResult({
          valid: false,
          message: data.error || `Delivery unavailable for ${cleaned}.`,
        });
      } else {
        const estDate = new Date();
        estDate.setDate(estDate.getDate() + (data.estimatedDays || 4));
        const formattedDate = estDate.toLocaleDateString("en-IN", {
          weekday: "short",
          day: "numeric",
          month: "short",
        });

        const locationLabel =
          data.city && data.state
            ? `${data.city}, ${data.state} (${cleaned})`
            : cleaned;

        setPincodeResult({
          valid: true,
          message: `Delivery available to ${locationLabel}`,
          deliveryDate: formattedDate,
          codAvailable: data.codAvailable,
        });
      }
    } catch {
      setPincodeResult({
        valid: false,
        message: "Could not verify pincode right now. Please try again.",
      });
    } finally {
      setCheckingPincode(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      showToast("Please login to submit a review", "info");
      return;
    }
    const trimmed = reviewComment.trim();
    if (trimmed.length < 5) {
      showToast("Please write at least 5 characters", "error");
      return;
    }

    setSubmittingReview(true);
    const displayName =
      profile?.full_name?.trim() ||
      user.email?.split("@")[0] ||
      "Verified Shopper";

    const { data, error } = await supabase
      .from("reviews")
      .upsert(
        {
          product_id: product.id,
          user_id: user.id,
          user_name: displayName,
          rating: reviewRating,
          comment: trimmed,
          verified_purchase: true,
        },
        { onConflict: "product_id,user_id" }
      )
      .select("*")
      .single();

    setSubmittingReview(false);

    if (error) {
      showToast("Could not post review. Please try again.", "error");
      return;
    }

    if (data) {
      const saved = data as Review;
      setReviews((prev) => [
        saved,
        ...prev.filter((r) => r.user_id !== user.id),
      ]);
      setReviewComment("");
      showToast("Thank you! Your review has been posted.");
    }
  };

  const displayRating =
    reviews.length > 0
      ? (
          reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
        ).toFixed(1)
      : Number(product.rating).toFixed(1);

  const displayRatingCount = Math.max(product.rating_count, reviews.length);

  return (
    <div className="max-w-[1360px] mx-auto px-4 lg:px-8 py-6">
      <nav className="text-xs text-[#7E818C] flex flex-wrap items-center gap-1.5 mb-6">
        <Link href="/" className="hover:text-[#282C3F]">
          Home
        </Link>
        <span>/</span>
        <Link
          href={`/products?category=${encodeURIComponent(product.category)}`}
          className="hover:text-[#282C3F]"
        >
          {product.category}
        </Link>
        <span>/</span>
        <Link
          href={`/products?category=${encodeURIComponent(
            product.category
          )}&sub=${encodeURIComponent(product.sub_category)}`}
          className="hover:text-[#282C3F]"
        >
          {product.sub_category}
        </Link>
        <span>/</span>
        <span className="font-bold text-[#282C3F] truncate max-w-xs">
          {product.brand} {product.title}
        </span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
        <div className="lg:col-span-7">
          <div className="hidden sm:grid grid-cols-2 gap-3">
            {product.images.map((imgUrl, idx) => (
              <button
                key={`${imgUrl}-${idx}`}
                type="button"
                onClick={() => {
                  setActiveImageIndex(idx);
                  setZoomOpen(true);
                }}
                className="group relative aspect-[3/4] bg-[#F5F5F6] overflow-hidden rounded-xs cursor-zoom-in border border-gray-100"
              >
                <Image
                  src={imgUrl}
                  alt={`${product.brand} ${product.title} view ${idx + 1}`}
                  fill
                  priority={idx === 0}
                  sizes="(max-width: 1024px) 50vw, 35vw"
                  className="object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <span className="absolute bottom-3 right-3 bg-white/85 p-1.5 rounded-full opacity-0 group-hover:opacity-100 transition-opacity shadow-sm">
                  <ZoomIn className="w-4 h-4 text-[#282C3F]" />
                </span>
              </button>
            ))}
          </div>

          <div className="sm:hidden space-y-3">
            <button
              type="button"
              onClick={() => setZoomOpen(true)}
              className="relative aspect-[3/4] w-full bg-[#F5F5F6] rounded-xs overflow-hidden block"
            >
              <Image
                src={product.images[activeImageIndex] || product.images[0]}
                alt={product.title}
                fill
                priority
                sizes="100vw"
                className="object-cover"
              />
              <span className="absolute bottom-3 right-3 bg-white/90 px-2.5 py-1 rounded-full text-[11px] font-bold text-[#282C3F] flex items-center gap-1 shadow-xs">
                <ZoomIn className="w-3.5 h-3.5" /> Zoom
              </span>
            </button>

            {product.images.length > 1 && (
              <div className="flex gap-2 overflow-x-auto">
                {product.images.map((imgUrl, idx) => (
                  <button
                    key={`${imgUrl}-thumb-${idx}`}
                    type="button"
                    onClick={() => setActiveImageIndex(idx)}
                    className={`relative w-16 h-20 rounded-xs overflow-hidden border-2 shrink-0 ${
                      activeImageIndex === idx
                        ? "border-[#FF3F6C]"
                        : "border-transparent"
                    }`}
                  >
                    <Image
                      src={imgUrl}
                      alt={`Thumbnail ${idx + 1}`}
                      fill
                      sizes="64px"
                      className="object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-5">
          {/* Brand, Title & Share Button */}
          <div className="border-b border-gray-200 pb-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h1 className="text-2xl font-extrabold text-[#282C3F]">
                  {product.brand}
                </h1>
                <p className="text-base sm:text-lg text-[#535766] mt-1">
                  {product.title}
                </p>
              </div>

              {/* Share Dropdown */}
              <div ref={shareRef} className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setShareMenuOpen((prev) => !prev)}
                  aria-label="Share product"
                  className="inline-flex items-center gap-1.5 px-3 py-2 border border-gray-300 hover:border-[#FF3F6C] hover:text-[#FF3F6C] rounded-full text-xs font-bold text-[#282C3F] transition-colors cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                  <span className="hidden sm:inline">Share</span>
                </button>

                {shareMenuOpen && (
                  <div className="absolute right-0 top-full mt-2 w-52 bg-white border border-gray-200 rounded-sm shadow-xl py-1.5 z-30">
                    <button
                      type="button"
                      onClick={handleShareWhatsApp}
                      className="w-full px-4 py-2.5 text-left text-xs font-bold text-[#282C3F] hover:bg-[#F5F5F6] flex items-center gap-2.5 cursor-pointer"
                    >
                      <MessageCircle className="w-4 h-4 text-[#25D366]" />
                      Share on WhatsApp
                    </button>

                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className="w-full px-4 py-2.5 text-left text-xs font-bold text-[#282C3F] hover:bg-[#F5F5F6] flex items-center gap-2.5 cursor-pointer"
                    >
                      {copiedLink ? (
                        <Check className="w-4 h-4 text-[#14958F]" />
                      ) : (
                        <Copy className="w-4 h-4 text-[#535766]" />
                      )}
                      {copiedLink ? "Link Copied!" : "Copy Product Link"}
                    </button>

                    {supportsNativeShare && (
                      <button
                        type="button"
                        onClick={handleNativeShare}
                        className="w-full px-4 py-2.5 text-left text-xs font-bold text-[#282C3F] hover:bg-[#F5F5F6] border-t border-gray-100 flex items-center gap-2.5 cursor-pointer"
                      >
                        <Share2 className="w-4 h-4 text-[#FF3F6C]" />
                        More Apps...
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            <a
              href="#customer-reviews"
              className="inline-flex items-center gap-2 mt-3 px-2.5 py-1 border border-gray-200 hover:border-[#282C3F] rounded-xs text-xs font-bold text-[#282C3F] transition-colors"
            >
              <span>{displayRating}</span>
              <Star className="w-3.5 h-3.5 fill-[#14958F] text-[#14958F]" />
              <span className="text-gray-300">|</span>
              <span className="font-normal text-[#535766]">
                {formatRatingCount(displayRatingCount)} Ratings
              </span>
            </a>
          </div>

          <div className="py-4">
            <div className="flex items-baseline flex-wrap gap-2.5">
              <span className="text-2xl font-extrabold text-[#282C3F]">
                {formatINR(product.price)}
              </span>
              {product.mrp > product.price && (
                <>
                  <span className="text-base text-[#7E818C]">
                    MRP{" "}
                    <span className="line-through">
                      {formatINR(product.mrp)}
                    </span>
                  </span>
                  <span className="text-base font-extrabold text-[#FF905A]">
                    ({product.discount_percent}% OFF)
                  </span>
                </>
              )}
            </div>
            <p className="text-xs font-bold text-[#03A685] mt-1">
              inclusive of all taxes
            </p>

            <div className="flex items-center gap-2 mt-3 text-xs text-[#535766]">
              <span className="font-bold uppercase text-[#282C3F]">
                Colour:
              </span>
              <span
                className="w-4 h-4 rounded-full border border-gray-300 inline-block"
                style={{ backgroundColor: product.color_hex }}
              />
              <span>{product.color}</span>
            </div>
          </div>

          {isCompletelyOutOfStock && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xs text-xs font-extrabold uppercase tracking-wide text-red-700">
              Currently Out of Stock — Save to Wishlist to check back later.
            </div>
          )}

          {/* Size Selector */}
          <div className="py-3">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-[#282C3F]">
                Select Size
              </span>
              <button
                type="button"
                onClick={() => setSizeChartOpen(true)}
                className="inline-flex items-center gap-1 text-xs font-extrabold uppercase text-[#FF3F6C] hover:underline cursor-pointer"
              >
                <Ruler className="w-3.5 h-3.5" /> Size Chart
              </button>
            </div>

            {sizeError && (
              <p className="text-xs font-bold text-red-600 mb-2">
                Please select an available size to add this item to your bag.
              </p>
            )}

            <div className="flex flex-wrap gap-3">
              {orderedSizes.map((sz) => {
                const stock = Number(product.sizes[sz]) || 0;
                const outOfStock = stock <= 0;
                const isSelected = selectedSize === sz;

                return (
                  <div key={sz} className="flex flex-col items-center">
                    <button
                      type="button"
                      disabled={outOfStock}
                      onClick={() => handleSizeSelect(sz)}
                      className={`relative min-w-[50px] h-12 px-3 rounded-full border text-sm font-bold transition-all ${
                        outOfStock
                          ? "border-gray-200 text-gray-300 bg-gray-50 cursor-not-allowed line-through"
                          : isSelected
                          ? "border-[#FF3F6C] text-[#FF3F6C] bg-[#FFF0F4] ring-1 ring-[#FF3F6C]"
                          : "border-gray-300 text-[#282C3F] hover:border-[#FF3F6C] cursor-pointer"
                      }`}
                    >
                      {sz}
                    </button>
                    {outOfStock ? (
                      <span className="text-[10px] font-bold text-gray-400 mt-1">
                        Sold out
                      </span>
                    ) : (
                      stock <= 5 && (
                        <span className="text-[10px] font-bold text-[#FF905A] mt-1">
                          {stock} left
                        </span>
                      )
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Quantity Selector */}
          {!isCompletelyOutOfStock && (
            <div className="py-3">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-[#282C3F]">
                  Quantity
                </span>
                {selectedSize && (
                  <span className="text-xs font-semibold text-[#535766]">
                    {selectedSizeStock} available in size {selectedSize}
                  </span>
                )}
              </div>

              <div className="inline-flex items-center border border-gray-300 rounded-xs bg-white">
                <button
                  type="button"
                  onClick={handleDecreaseQty}
                  disabled={quantity <= 1}
                  aria-label="Decrease quantity"
                  className="w-10 h-10 flex items-center justify-center text-[#282C3F] hover:bg-gray-100 disabled:text-gray-300 disabled:hover:bg-white cursor-pointer disabled:cursor-not-allowed"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-12 text-center text-sm font-extrabold text-[#282C3F] select-none">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={handleIncreaseQty}
                  disabled={quantity >= maxAllowedQty}
                  aria-label="Increase quantity"
                  className="w-10 h-10 flex items-center justify-center text-[#282C3F] hover:bg-gray-100 disabled:text-gray-300 disabled:hover:bg-white cursor-pointer disabled:cursor-not-allowed"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-3 mt-5 pb-6 border-b border-gray-200">
            {isCompletelyOutOfStock ? (
              <button
                type="button"
                disabled
                className="flex-1 flex items-center justify-center gap-2 py-3.5 px-6 bg-gray-300 text-gray-600 text-sm font-extrabold uppercase tracking-wider rounded-xs cursor-not-allowed"
              >
                Out of Stock
              </button>
            ) : addedToBag ? (
              <Link
                href="/cart"
                className="flex-1 flex items-center justify-center gap-2 py-3.5 px-6 bg-[#14958F] hover:bg-[#117e79] text-white text-sm font-extrabold uppercase tracking-wider rounded-xs shadow-sm transition-colors"
              >
                Go to Bag <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <button
                type="button"
                onClick={handleAddToBag}
                className="flex-1 flex items-center justify-center gap-2 py-3.5 px-6 bg-[#FF3F6C] hover:bg-[#e6325d] text-white text-sm font-extrabold uppercase tracking-wider rounded-xs shadow-sm transition-colors cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4" />
                Add {quantity > 1 ? `${quantity} Items` : "to Bag"}
              </button>
            )}

            <button
              type="button"
              onClick={() => toggleWishlist(product)}
              className={`sm:w-44 flex items-center justify-center gap-2 py-3.5 px-5 border text-sm font-extrabold uppercase tracking-wider rounded-xs transition-colors cursor-pointer ${
                wishlisted
                  ? "border-[#282C3F] bg-[#282C3F] text-white"
                  : "border-gray-300 text-[#282C3F] hover:border-[#282C3F]"
              }`}
            >
              <Heart
                className={`w-4 h-4 ${
                  wishlisted ? "fill-[#FF3F6C] text-[#FF3F6C]" : ""
                }`}
              />
              {wishlisted ? "Wishlisted" : "Wishlist"}
            </button>
          </div>

          {/* Real India Post Pincode Checker */}
          <div className="py-5 border-b border-gray-200">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold uppercase tracking-wider text-[#282C3F] mb-3">
              <Truck className="w-4 h-4" /> Delivery Options
            </div>

            <form
              onSubmit={handlePincodeCheck}
              className="flex items-center max-w-sm border border-gray-300 rounded-xs overflow-hidden focus-within:border-[#282C3F]"
            >
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={pincode}
                onChange={(e) =>
                  setPincode(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                placeholder="Enter 6-digit Indian Pincode"
                className="flex-1 px-3.5 py-2.5 text-sm text-[#282C3F] outline-none"
              />
              <button
                type="submit"
                disabled={checkingPincode}
                className="px-4 py-2.5 text-xs font-extrabold uppercase text-[#FF3F6C] hover:bg-pink-50 transition-colors disabled:opacity-50 cursor-pointer"
              >
                {checkingPincode ? "..." : "Check"}
              </button>
            </form>

            {pincodeResult ? (
              pincodeResult.valid ? (
                <div className="mt-3 space-y-1.5 text-xs text-[#282C3F]">
                  <p className="flex items-center gap-2 font-bold text-[#03A685]">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    Get it by {pincodeResult.deliveryDate} —{" "}
                    {pincodeResult.message}
                  </p>
                  <p className="text-[#535766] pl-6">
                    Pay on delivery (COD) available • Free shipping on orders
                    above ₹999
                  </p>
                </div>
              ) : (
                <p className="mt-2 text-xs font-semibold text-red-600">
                  {pincodeResult.message}
                </p>
              )
            ) : (
              <p className="text-[11px] text-[#7E818C] mt-2">
                Verified via India Post to check delivery ETA &amp; Pay on
                Delivery availability
              </p>
            )}

            <div className="mt-4 space-y-1.5 text-xs text-[#535766]">
              <p className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#282C3F]" /> 100% Original
                Products
              </p>
              <p className="flex items-center gap-2">
                <RotateCcw className="w-4 h-4 text-[#282C3F]" /> Easy 14 days
                returns and exchanges
              </p>
            </div>
          </div>

          {/* Accordions */}
          <div className="divide-y divide-gray-200">
            <div>
              <button
                type="button"
                onClick={() =>
                  setOpenAccordion(openAccordion === "details" ? "" : "details")
                }
                className="w-full py-4 flex items-center justify-between text-xs sm:text-sm font-extrabold uppercase tracking-wider text-[#282C3F]"
              >
                <span>Product Details</span>
                {openAccordion === "details" ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>
              {openAccordion === "details" && (
                <div className="pb-4 text-sm text-[#535766] leading-relaxed space-y-2">
                  <p>{product.description}</p>
                  <div className="grid grid-cols-2 gap-2 pt-2 text-xs">
                    <div>
                      <span className="text-[#7E818C] block">Category</span>
                      <span className="font-semibold text-[#282C3F]">
                        {product.category} / {product.sub_category}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#7E818C] block">Ideal For</span>
                      <span className="font-semibold text-[#282C3F]">
                        {product.gender}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div>
              <button
                type="button"
                onClick={() =>
                  setOpenAccordion(
                    openAccordion === "material" ? "" : "material"
                  )
                }
                className="w-full py-4 flex items-center justify-between text-xs sm:text-sm font-extrabold uppercase tracking-wider text-[#282C3F]"
              >
                <span>Material &amp; Care</span>
                {openAccordion === "material" ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>
              {openAccordion === "material" && (
                <p className="pb-4 text-sm text-[#535766] leading-relaxed">
                  {product.material_care}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Customer Reviews */}
      <section
        id="customer-reviews"
        className="mt-14 pt-10 border-t border-gray-200"
      >
        <h2 className="text-lg sm:text-xl font-extrabold uppercase tracking-wider text-[#282C3F] mb-6">
          Customer Ratings &amp; Reviews
        </h2>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 space-y-6">
            <div className="flex items-center gap-4 p-5 bg-[#FAFBFC] border border-gray-200 rounded-sm">
              <div className="flex items-center gap-1.5">
                <span className="text-4xl font-extrabold text-[#282C3F]">
                  {displayRating}
                </span>
                <Star className="w-7 h-7 fill-[#14958F] text-[#14958F]" />
              </div>
              <div className="border-l border-gray-300 pl-4 text-xs text-[#535766]">
                <p className="font-bold text-sm text-[#282C3F]">
                  {formatRatingCount(displayRatingCount)} Verified Ratings
                </p>
                <p className="mt-0.5">
                  {reviews.length} written customer{" "}
                  {reviews.length === 1 ? "review" : "reviews"}
                </p>
              </div>
            </div>

            <div className="p-5 border border-gray-200 rounded-sm">
              <h3 className="text-sm font-extrabold uppercase tracking-wide text-[#282C3F] mb-3">
                Write a Review
              </h3>
              {user ? (
                <form onSubmit={handleReviewSubmit} className="space-y-4">
                  <div>
                    <label className="text-xs font-bold text-[#535766] block mb-1.5">
                      Your Rating
                    </label>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setReviewRating(star)}
                          aria-label={`Rate ${star} stars`}
                          className="p-1 cursor-pointer"
                        >
                          <Star
                            className={`w-6 h-6 ${
                              star <= reviewRating
                                ? "fill-[#FFB400] text-[#FFB400]"
                                : "text-gray-300"
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-[#535766] block mb-1.5">
                      Your Review
                    </label>
                    <textarea
                      rows={3}
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="Share your thoughts on fabric quality, fit, and colour..."
                      className="w-full border border-gray-300 rounded-xs p-3 text-sm text-[#282C3F] outline-none focus:border-[#FF3F6C]"
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submittingReview}
                    className="px-6 py-2.5 bg-[#282C3F] hover:bg-[#FF3F6C] text-white text-xs font-extrabold uppercase tracking-wider rounded-xs transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {submittingReview ? "Posting..." : "Submit Review"}
                  </button>
                </form>
              ) : (
                <div className="text-sm text-[#535766]">
                  <p>Sign in to rate this product and share your review.</p>
                  <Link
                    href="/auth"
                    className="inline-block mt-3 px-5 py-2 border border-[#FF3F6C] text-[#FF3F6C] hover:bg-[#FF3F6C] hover:text-white text-xs font-extrabold uppercase tracking-wider rounded-xs transition-colors"
                  >
                    Login to Review
                  </Link>
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-7">
            {reviews.length > 0 ? (
              <div className="divide-y divide-gray-200">
                {reviews.map((rev) => (
                  <div key={rev.id} className="py-4 first:pt-0">
                    <div className="flex items-center gap-2.5 mb-2">
                      <span className="inline-flex items-center gap-1 bg-[#14958F] text-white text-xs font-bold px-2 py-0.5 rounded-xs">
                        {rev.rating} <Star className="w-3 h-3 fill-white" />
                      </span>
                      <span className="text-xs font-bold text-[#282C3F]">
                        {rev.user_name}
                      </span>
                      {rev.verified_purchase && (
                        <span className="text-[11px] text-[#7E818C]">
                          • Verified Buyer
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-[#535766] leading-relaxed">
                      {rev.comment}
                    </p>
                    <p className="text-[11px] text-[#7E818C] mt-2">
                      {new Date(rev.created_at).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-8 bg-[#FAFBFC] border border-dashed border-gray-300 rounded-sm text-center text-sm text-[#535766]">
                No written reviews yet. Be the first to review this{" "}
                {product.brand} item!
              </div>
            )}
          </div>
        </div>
      </section>

      {similarProducts.length > 0 && (
        <section className="mt-16 pt-10 border-t border-gray-200">
          <h2 className="text-lg sm:text-xl font-extrabold uppercase tracking-wider text-[#282C3F] mb-6">
            Similar Products
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {similarProducts.map((sim) => (
              <ProductCard key={sim.id} product={sim} />
            ))}
          </div>
        </section>
      )}

      {zoomOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          onClick={() => setZoomOpen(false)}
        >
          <button
            type="button"
            onClick={() => setZoomOpen(false)}
            aria-label="Close zoom view"
            className="absolute top-5 right-5 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center"
          >
            <X className="w-6 h-6" />
          </button>

          <div
            className="relative max-w-2xl w-full aspect-[3/4] max-h-[85vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <Image
              src={product.images[activeImageIndex] || product.images[0]}
              alt={product.title}
              fill
              sizes="(max-width: 768px) 95vw, 672px"
              className="object-contain"
            />
          </div>

          {product.images.length > 1 && (
            <div
              className="absolute bottom-5 flex gap-2"
              onClick={(e) => e.stopPropagation()}
            >
              {product.images.map((imgUrl, idx) => (
                <button
                  key={`zoom-thumb-${idx}`}
                  type="button"
                  onClick={() => setActiveImageIndex(idx)}
                  className={`relative w-12 h-16 rounded-xs overflow-hidden border-2 ${
                    activeImageIndex === idx
                      ? "border-[#FF3F6C]"
                      : "border-white/40"
                  }`}
                >
                  <Image
                    src={imgUrl}
                    alt={`View ${idx + 1}`}
                    fill
                    sizes="48px"
                    className="object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {sizeChartOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setSizeChartOpen(false)}
        >
          <div
            className="bg-white rounded-sm shadow-2xl max-w-md w-full p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-gray-200 pb-3 mb-4">
              <div>
                <h3 className="text-base font-extrabold text-[#282C3F]">
                  Size Chart — {product.brand}
                </h3>
                <p className="text-xs text-[#7E818C]">
                  {product.category === "Footwear"
                    ? "Standard Indian / UK Footwear Sizing"
                    : "Garment measurements in inches"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSizeChartOpen(false)}
                aria-label="Close size chart"
              >
                <X className="w-5 h-5 text-[#282C3F]" />
              </button>
            </div>

            {product.category === "Footwear" ? (
              <table className="w-full text-sm text-left border-collapse">
                <thead>
                  <tr className="bg-[#F5F5F6] text-xs uppercase text-[#282C3F]">
                    <th className="p-2.5">Label</th>
                    <th className="p-2.5">UK / IND</th>
                    <th className="p-2.5">EU</th>
                    <th className="p-2.5">Foot Length</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 text-[#535766]">
                  {FOOTWEAR_SIZE_CHART.map((row) => (
                    <tr key={row.size}>
                      <td className="p-2.5 font-bold text-[#282C3F]">
                        {row.size}
                      </td>
                      <td className="p-2.5">{row.uk}</td>
                      <td className="p-2.5">{row.eu}</td>
                      <td className="p-2.5">{row.cm}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <table className="w-full text-sm text-left border-collapse">
                <thead>
                  <tr className="bg-[#F5F5F6] text-xs uppercase text-[#282C3F]">
                    <th className="p-2.5">Size</th>
                    <th className="p-2.5">Chest (in)</th>
                    <th className="p-2.5">Waist (in)</th>
                    <th className="p-2.5">Length (in)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 text-[#535766]">
                  {APPAREL_SIZE_CHART.map((row) => (
                    <tr key={row.size}>
                      <td className="p-2.5 font-bold text-[#282C3F]">
                        {row.size}
                      </td>
                      <td className="p-2.5">{row.chest}&quot;</td>
                      <td className="p-2.5">{row.waist}&quot;</td>
                      <td className="p-2.5">{row.length}&quot;</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
}