"use client";

import React, { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ShoppingBag,
  Trash2,
  Tag,
  Heart,
  Truck,
  X,
  CheckCircle2,
  ShieldCheck,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useStore } from "@/context/StoreContext";
import { Coupon } from "@/types";
import { formatINR } from "@/lib/utils";

const FREE_SHIPPING_THRESHOLD = 999;
const SHIPPING_FEE = 79;
const COUPON_STORAGE_KEY = "vastra_applied_coupon";

export default function CartPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const {
    user,
    cart,
    updateCartQuantity,
    updateCartSize,
    removeFromCart,
    toggleWishlist,
    isInWishlist,
    showToast,
  } = useStore();

  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [couponError, setCouponError] = useState("");
  const [checkingCoupon, setCheckingCoupon] = useState(false);

  const totalMrp = cart.reduce(
    (sum, item) => sum + item.product.mrp * item.quantity,
    0
  );
  const subtotal = cart.reduce(
    (sum, item) => sum + item.product.price * item.quantity,
    0
  );
  const mrpDiscount = Math.max(0, totalMrp - subtotal);

  // Restore coupon if already applied in this session
  useEffect(() => {
    const savedCode = sessionStorage.getItem(COUPON_STORAGE_KEY);
    if (savedCode && subtotal > 0 && !appliedCoupon) {
      validateCouponCode(savedCode, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subtotal]);

  const validateCouponCode = async (rawCode: string, silent = false) => {
    const code = rawCode.trim().toUpperCase();
    if (!code) return;

    setCheckingCoupon(true);
    setCouponError("");

    const { data, error } = await supabase
      .from("coupons")
      .select("*")
      .eq("code", code)
      .eq("is_active", true)
      .maybeSingle();

    setCheckingCoupon(false);

    if (error || !data) {
      setAppliedCoupon(null);
      sessionStorage.removeItem(COUPON_STORAGE_KEY);
      if (!silent) setCouponError(`Promo code "${code}" is invalid or expired.`);
      return;
    }

    const coupon = data as Coupon;
    if (subtotal < coupon.min_order_amount) {
      setAppliedCoupon(null);
      sessionStorage.removeItem(COUPON_STORAGE_KEY);
      if (!silent) {
        setCouponError(
          `Add items worth ${formatINR(
            coupon.min_order_amount - subtotal
          )} more to use ${coupon.code} (min. order ${formatINR(
            coupon.min_order_amount
          )}).`
        );
      }
      return;
    }

    setAppliedCoupon(coupon);
    setCouponInput(coupon.code);
    sessionStorage.setItem(COUPON_STORAGE_KEY, coupon.code);
    if (!silent) showToast(`Coupon ${coupon.code} applied!`);
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
    setCouponInput("");
    setCouponError("");
    sessionStorage.removeItem(COUPON_STORAGE_KEY);
    showToast("Coupon removed", "info");
  };

  // Re-check minimum order amount if cart subtotal changes
  const activeCouponValid =
    appliedCoupon && subtotal >= appliedCoupon.min_order_amount;

  const couponDiscount = useMemo(() => {
    if (!activeCouponValid || !appliedCoupon) return 0;
    let discount =
      appliedCoupon.discount_type === "percentage"
        ? Math.round((subtotal * appliedCoupon.discount_value) / 100)
        : appliedCoupon.discount_value;
    if (appliedCoupon.max_discount) {
      discount = Math.min(discount, appliedCoupon.max_discount);
    }
    return Math.min(discount, subtotal);
  }, [activeCouponValid, appliedCoupon, subtotal]);

  const shippingFee =
    subtotal >= FREE_SHIPPING_THRESHOLD || subtotal === 0 ? 0 : SHIPPING_FEE;
  const totalAmount = Math.max(0, subtotal - couponDiscount + shippingFee);

  const handleCheckout = () => {
    if (!user) {
      showToast("Please sign in to complete your order", "info");
      router.push("/auth?redirect=/checkout");
      return;
    }
    router.push("/checkout");
  };

  if (cart.length === 0) {
    return (
      <div className="max-w-lg mx-auto px-4 py-24 text-center">
        <ShoppingBag className="w-14 h-14 text-gray-300 mx-auto mb-4" />
        <h1 className="text-xl font-extrabold text-[#282C3F]">
          Hey, it feels so light!
        </h1>
        <p className="text-sm text-[#535766] mt-1.5">
          There is nothing in your bag. Let&apos;s add some fresh styles.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/products"
            className="px-7 py-3 bg-[#FF3F6C] hover:bg-[#e6325d] text-white text-xs font-extrabold uppercase tracking-wider rounded-xs"
          >
            Explore Fashion
          </Link>
          <Link
            href="/wishlist"
            className="px-7 py-3 border border-[#FF3F6C] text-[#FF3F6C] hover:bg-[#FFF0F4] text-xs font-extrabold uppercase tracking-wider rounded-xs"
          >
            Add from Wishlist
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1160px] mx-auto px-4 lg:px-8 py-8">
      {/* Step Header */}
      <div className="flex items-center justify-center gap-3 text-xs font-extrabold uppercase tracking-widest text-[#7E818C] pb-6 mb-8 border-b border-gray-200">
        <span className="text-[#14958F] border-b-2 border-[#14958F] pb-1">
          1. Bag
        </span>
        <span>---------</span>
        <span>2. Address &amp; Payment</span>
        <span>---------</span>
        <span>3. Confirmation</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Cart Items */}
        <div className="lg:col-span-7 space-y-4">
          {/* Free Delivery Progress Banner */}
          <div className="p-3.5 bg-[#F4FFF9] border border-[#C6F6D5] rounded-xs flex items-center gap-3 text-xs font-semibold text-[#282C3F]">
            <Truck className="w-4 h-4 text-[#14958F] shrink-0" />
            {subtotal >= FREE_SHIPPING_THRESHOLD ? (
              <span>
                Yay! You unlocked{" "}
                <strong className="text-[#14958F]">FREE Shipping</strong> on
                this order.
              </span>
            ) : (
              <span>
                Add{" "}
                <strong className="text-[#FF3F6C]">
                  {formatINR(FREE_SHIPPING_THRESHOLD - subtotal)}
                </strong>{" "}
                more to get <strong>FREE Delivery</strong> (save ₹79).
              </span>
            )}
          </div>

          <div className="flex items-center justify-between pt-2">
            <h1 className="text-base font-extrabold text-[#282C3F]">
              Shopping Bag ({cart.reduce((s, i) => s + i.quantity, 0)} items)
            </h1>
            <span className="text-sm font-extrabold text-[#282C3F]">
              Total: {formatINR(totalAmount)}
            </span>
          </div>

          {/* Item Cards */}
          {cart.map((item) => {
            const availableSizes = Object.entries(item.product.sizes || {})
              .filter(([, stock]) => stock > 0)
              .map(([sz]) => sz);

            return (
              <div
                key={`${item.product_id}-${item.size}`}
                className="relative border border-gray-200 rounded-sm p-4 flex gap-4 bg-white"
              >
                <Link
                  href={`/products/${item.product.slug}`}
                  className="relative w-24 sm:w-28 aspect-[3/4] bg-[#F5F5F6] rounded-xs overflow-hidden shrink-0"
                >
                  <Image
                    src={item.product.images[0]}
                    alt={item.product.title}
                    fill
                    sizes="112px"
                    className="object-cover"
                  />
                </Link>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        href={`/products/${item.product.slug}`}
                        className="text-sm font-extrabold text-[#282C3F] hover:text-[#FF3F6C]"
                      >
                        {item.product.brand}
                      </Link>
                      <p className="text-xs sm:text-sm text-[#535766] truncate">
                        {item.product.title}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.product_id, item.size)}
                      aria-label="Remove item"
                      className="text-gray-400 hover:text-red-600 p-1 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Size & Qty Controls */}
                  <div className="flex flex-wrap items-center gap-3 mt-3">
                    <label className="inline-flex items-center gap-1.5 bg-[#F5F5F6] px-2.5 py-1 rounded-xs text-xs font-bold text-[#282C3F]">
                      <span>Size:</span>
                      <select
                        value={item.size}
                        onChange={(e) =>
                          updateCartSize(
                            item.product_id,
                            item.size,
                            e.target.value
                          )
                        }
                        className="bg-transparent outline-none cursor-pointer font-extrabold"
                      >
                        {(availableSizes.length > 0
                          ? availableSizes
                          : [item.size]
                        ).map((sz) => (
                          <option key={sz} value={sz}>
                            {sz}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="inline-flex items-center gap-1.5 bg-[#F5F5F6] px-2.5 py-1 rounded-xs text-xs font-bold text-[#282C3F]">
                      <span>Qty:</span>
                      <select
                        value={item.quantity}
                        onChange={(e) =>
                          updateCartQuantity(
                            item.product_id,
                            item.size,
                            Number(e.target.value)
                          )
                        }
                        className="bg-transparent outline-none cursor-pointer font-extrabold"
                      >
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((qty) => (
                          <option key={qty} value={qty}>
                            {qty}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  {/* Price Row */}
                  <div className="flex items-baseline flex-wrap gap-2 mt-3">
                    <span className="text-sm font-extrabold text-[#282C3F]">
                      {formatINR(item.product.price * item.quantity)}
                    </span>
                    {item.product.mrp > item.product.price && (
                      <>
                        <span className="text-xs text-[#7E818C] line-through">
                          {formatINR(item.product.mrp * item.quantity)}
                        </span>
                        <span className="text-xs font-bold text-[#FF905A]">
                          {item.product.discount_percent}% OFF
                        </span>
                      </>
                    )}
                  </div>

                  {/* Action Links */}
                  <div className="flex items-center gap-4 mt-3 pt-2.5 border-t border-gray-100 text-[11px] font-bold uppercase text-[#535766]">
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.product_id, item.size)}
                      className="inline-flex items-center gap-1 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Remove
                    </button>
                    {!isInWishlist(item.product_id) && (
                      <button
                        type="button"
                        onClick={async () => {
                          await toggleWishlist(item.product);
                          await removeFromCart(item.product_id, item.size);
                        }}
                        className="inline-flex items-center gap-1 hover:text-[#FF3F6C] cursor-pointer"
                      >
                        <Heart className="w-3.5 h-3.5" /> Move to Wishlist
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Right: Coupons & Price Details */}
        <div className="lg:col-span-5 lg:border-l lg:border-gray-200 lg:pl-8 space-y-6">
          {/* Coupons Section */}
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#535766] mb-3 flex items-center gap-1.5">
              <Tag className="w-4 h-4 text-[#282C3F]" /> Apply Promo Code
            </p>

            {activeCouponValid && appliedCoupon ? (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xs flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    <strong>{appliedCoupon.code}</strong> applied — saving{" "}
                    <strong>{formatINR(couponDiscount)}</strong>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={removeCoupon}
                  className="text-xs font-extrabold uppercase text-red-600 hover:underline cursor-pointer"
                >
                  Remove
                </button>
              </div>
            ) : (
              <>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    validateCouponCode(couponInput);
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) =>
                      setCouponInput(e.target.value.toUpperCase())
                    }
                    placeholder="Enter code (e.g., WELCOME10)"
                    className="flex-1 border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3 py-2 text-xs font-bold uppercase outline-none"
                  />
                  <button
                    type="submit"
                    disabled={checkingCoupon}
                    className="px-4 py-2 border border-[#FF3F6C] text-[#FF3F6C] hover:bg-[#FF3F6C] hover:text-white text-xs font-extrabold uppercase rounded-xs transition-colors cursor-pointer"
                  >
                    {checkingCoupon ? "..." : "Apply"}
                  </button>
                </form>

                {couponError && (
                  <p className="text-xs text-red-600 font-semibold mt-2">
                    {couponError}
                  </p>
                )}

                {/* Quick Apply Pills */}
                <div className="flex flex-wrap gap-2 mt-3">
                  {[
                    { code: "WELCOME10", hint: "10% off (₹499+)" },
                    { code: "FLAT200", hint: "₹200 off (₹1,499+)" },
                    { code: "FESTIVE15", hint: "15% off (₹1,999+)" },
                  ].map((c) => (
                    <button
                      key={c.code}
                      type="button"
                      onClick={() => validateCouponCode(c.code)}
                      className="text-[11px] border border-dashed border-gray-400 hover:border-[#FF3F6C] px-2.5 py-1 rounded-xs text-[#282C3F] hover:text-[#FF3F6C] cursor-pointer"
                    >
                      <strong>{c.code}</strong> · {c.hint}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Price Breakdown */}
          <div className="border-t border-gray-200 pt-5">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#535766] mb-4">
              Price Details ({cart.reduce((s, i) => s + i.quantity, 0)} Items)
            </h2>

            <div className="space-y-2.5 text-sm text-[#282C3F]">
              <div className="flex justify-between">
                <span>Total MRP</span>
                <span>{formatINR(totalMrp)}</span>
              </div>

              <div className="flex justify-between">
                <span>Discount on MRP</span>
                <span className="text-[#03A685] font-semibold">
                  -{formatINR(mrpDiscount)}
                </span>
              </div>

              {couponDiscount > 0 && (
                <div className="flex justify-between">
                  <span>Coupon Discount ({appliedCoupon?.code})</span>
                  <span className="text-[#03A685] font-semibold">
                    -{formatINR(couponDiscount)}
                  </span>
                </div>
              )}

              <div className="flex justify-between">
                <span>Shipping Fee</span>
                {shippingFee === 0 ? (
                  <span className="text-[#03A685] font-bold">FREE</span>
                ) : (
                  <span>{formatINR(shippingFee)}</span>
                )}
              </div>

              <div className="border-t border-gray-200 pt-3 mt-3 flex justify-between text-base font-extrabold text-[#282C3F]">
                <span>Total Amount</span>
                <span>{formatINR(totalAmount)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleCheckout}
              className="w-full mt-6 py-3.5 bg-[#FF3F6C] hover:bg-[#e6325d] text-white text-sm font-extrabold uppercase tracking-wider rounded-xs shadow-sm transition-colors cursor-pointer"
            >
              {user ? "Place Order" : "Login to Place Order"}
            </button>

            <p className="mt-3 text-[11px] text-[#7E818C] flex items-center justify-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#14958F]" />
              Safe &amp; Secure Payments • 100% Authentic Products
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}