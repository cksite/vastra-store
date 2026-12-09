"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import {
  MapPin,
  CreditCard,
  Banknote,
  Smartphone,
  ShieldCheck,
  CheckCircle2,
  Loader2,
  Lock,
  Store,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useStore } from "@/context/StoreContext";
import { Coupon, ShippingAddress } from "@/types";
import { formatINR } from "@/lib/utils";
import { triggerEmailNotification } from "@/lib/notifyClient";

const FREE_SHIPPING_THRESHOLD = 999;
const SHIPPING_FEE = 79;
const COUPON_STORAGE_KEY = "vastra_applied_coupon";

const INDIAN_STATES = [
  "Andaman and Nicobar Islands",
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chandigarh",
  "Chhattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jammu and Kashmir",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Ladakh",
  "Lakshadweep",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Puducherry",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
];

type PaymentMethod = "COD" | "UPI" | "CARD";

export default function CheckoutPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const {
    user,
    profile,
    authLoading,
    cart,
    clearCart,
    refreshProfile,
    showToast,
  } = useStore();

  const [address, setAddress] = useState<ShippingAddress>({
    full_name: "",
    phone: "",
    pincode: "",
    address_line: "",
    locality: "",
    city: "",
    state: "West Bengal",
  });
  const [saveAsDefault, setSaveAsDefault] = useState(true);
  const [pincodeLookupStatus, setPincodeLookupStatus] = useState<{
    loading: boolean;
    message: string;
    isError?: boolean;
  }>({ loading: false, message: "" });

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("COD");
  const [upiId, setUpiId] = useState("success@razorpay");
  const [cardNumber, setCardNumber] = useState("4111 1111 1111 1111");
  const [cardExpiry, setCardExpiry] = useState("12/29");
  const [cardCvv, setCardCvv] = useState("123");

  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [placingOrder, setPlacingOrder] = useState(false);
  const [simulatingGateway, setSimulatingGateway] = useState(false);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/auth?redirect=/checkout");
    }
  }, [authLoading, user, router]);

  useEffect(() => {
    if (profile?.default_address) {
      setAddress(profile.default_address);
    } else if (profile) {
      setAddress((prev) => ({
        ...prev,
        full_name: prev.full_name || profile.full_name || "",
        phone: prev.phone || profile.phone || "",
      }));
    }
  }, [profile]);

  const distinctSellerCount = useMemo(() => {
    const sellers = new Set(cart.map((c) => c.product.seller_id || "default"));
    return sellers.size;
  }, [cart]);

  const handlePincodeChange = async (rawPin: string) => {
    const pin = rawPin.replace(/\D/g, "").slice(0, 6);
    setAddress((prev) => ({ ...prev, pincode: pin }));

    if (pin.length < 6) {
      setPincodeLookupStatus({ loading: false, message: "" });
      return;
    }

    setPincodeLookupStatus({ loading: true, message: "Verifying pincode..." });
    try {
      const res = await fetch(`/api/pincode?pin=${pin}`);
      const data = await res.json();

      if (!data.valid) {
        setPincodeLookupStatus({
          loading: false,
          message: data.error || "Invalid Indian pincode.",
          isError: true,
        });
        return;
      }

      if (data.city || data.state) {
        setAddress((prev) => ({
          ...prev,
          city: data.city || prev.city,
          state: INDIAN_STATES.includes(data.state) ? data.state : prev.state,
          locality: prev.locality || data.locality || "",
        }));
        setPincodeLookupStatus({
          loading: false,
          message: `Verified: ${data.city}, ${data.state}`,
        });
      } else {
        setPincodeLookupStatus({ loading: false, message: "" });
      }
    } catch {
      setPincodeLookupStatus({ loading: false, message: "" });
    }
  };

  const subtotal = cart.reduce(
    (sum, item) => sum + item.product.price * item.quantity,
    0
  );
  const totalMrp = cart.reduce(
    (sum, item) => sum + item.product.mrp * item.quantity,
    0
  );

  useEffect(() => {
    const loadCoupon = async () => {
      const code = sessionStorage.getItem(COUPON_STORAGE_KEY);
      if (!code || subtotal <= 0) return;
      const { data } = await supabase
        .from("coupons")
        .select("*")
        .eq("code", code)
        .eq("is_active", true)
        .maybeSingle();

      if (data && subtotal >= data.min_order_amount) {
        setAppliedCoupon(data as Coupon);
      }
    };
    loadCoupon();
  }, [subtotal, supabase]);

  const couponDiscount = useMemo(() => {
    if (!appliedCoupon || subtotal < appliedCoupon.min_order_amount) return 0;
    let discount =
      appliedCoupon.discount_type === "percentage"
        ? Math.round((subtotal * appliedCoupon.discount_value) / 100)
        : appliedCoupon.discount_value;
    if (appliedCoupon.max_discount) {
      discount = Math.min(discount, appliedCoupon.max_discount);
    }
    return Math.min(discount, subtotal);
  }, [appliedCoupon, subtotal]);

  const shippingFee =
    subtotal >= FREE_SHIPPING_THRESHOLD || subtotal === 0 ? 0 : SHIPPING_FEE;
  const totalAmount = Math.max(0, subtotal - couponDiscount + shippingFee);

  const validateAddress = (): string | null => {
    if (address.full_name.trim().length < 2)
      return "Enter receiver's full name.";
    if (!/^[6-9]\d{9}$/.test(address.phone.trim()))
      return "Enter a valid 10-digit Indian mobile number.";
    if (!/^[1-9]\d{5}$/.test(address.pincode.trim()))
      return "Enter a valid 6-digit Indian pincode.";
    if (pincodeLookupStatus.isError)
      return "Please enter a valid serviceable Indian pincode.";
    if (address.address_line.trim().length < 5)
      return "Enter your house number, street, or building.";
    if (address.city.trim().length < 2) return "Enter your city or district.";
    if (!address.state) return "Select your state.";

    if (paymentMethod === "UPI" && !upiId.includes("@")) {
      return "Enter a valid UPI ID (e.g., name@upi or success@razorpay).";
    }
    if (
      paymentMethod === "CARD" &&
      cardNumber.replace(/\s/g, "").length < 16
    ) {
      return "Enter a valid 16-digit card number.";
    }
    return null;
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || cart.length === 0) return;

    const validationError = validateAddress();
    if (validationError) {
      setFormError(validationError);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    setFormError("");
    setPlacingOrder(true);

    try {
      if (paymentMethod !== "COD") {
        setSimulatingGateway(true);
        await new Promise((resolve) => setTimeout(resolve, 1600));
        setSimulatingGateway(false);
      }

      if (saveAsDefault) {
        await supabase
          .from("profiles")
          .update({
            full_name: address.full_name.trim(),
            phone: address.phone.trim(),
            default_address: address,
            updated_at: new Date().toISOString(),
          })
          .eq("id", user.id);
        await refreshProfile();
      }

      const itemsPayload = cart.map((item) => ({
        product_id: item.product_id,
        size: item.size,
        quantity: item.quantity,
      }));

      const { data: orderResult, error: rpcError } = await supabase.rpc(
        "place_order_with_stock",
        {
          p_payment_method: paymentMethod,
          p_payment_status: paymentMethod === "COD" ? "Pending" : "Paid",
          p_discount_amount: couponDiscount,
          p_coupon_code: appliedCoupon ? appliedCoupon.code : null,
          p_shipping_address: address,
          p_items: itemsPayload,
        }
      );

      if (rpcError || !orderResult) {
        throw new Error(rpcError?.message || "Failed to place order.");
      }

      const orderNumbers: string[] = Array.isArray(orderResult.order_numbers)
        ? orderResult.order_numbers
        : [orderResult.order_number];

      // Fire background confirmation & seller alert emails
      triggerEmailNotification({ event: "order_placed", orderNumbers });

      await clearCart();
      sessionStorage.removeItem(COUPON_STORAGE_KEY);
      showToast(
        orderNumbers.length > 1
          ? `${orderNumbers.length} seller shipments placed successfully!`
          : `Order ${orderNumbers[0]} placed successfully!`
      );
      router.replace(
        `/orders?placed=${encodeURIComponent(orderNumbers.join(","))}`
      );
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : "Could not complete your order. Please try again."
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
      setPlacingOrder(false);
    }
  };

  if (authLoading || !user) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center text-sm text-gray-500">
        Loading checkout...
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center">
        <h1 className="text-xl font-extrabold text-[#282C3F]">
          Your Bag is Empty
        </h1>
        <p className="text-sm text-[#535766] mt-2">
          Add products to your shopping bag before proceeding to checkout.
        </p>
        <Link
          href="/products"
          className="inline-block mt-6 px-6 py-3 bg-[#FF3F6C] text-white text-xs font-extrabold uppercase tracking-wider rounded-xs"
        >
          Shop Now
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-[1160px] mx-auto px-4 lg:px-8 py-8">
      <div className="flex items-center justify-center gap-3 text-xs font-extrabold uppercase tracking-widest text-[#7E818C] pb-6 mb-8 border-b border-gray-200">
        <Link href="/cart" className="hover:text-[#282C3F]">
          1. Bag
        </Link>
        <span>---------</span>
        <span className="text-[#14958F] border-b-2 border-[#14958F] pb-1">
          2. Address &amp; Payment
        </span>
        <span>---------</span>
        <span>3. Confirmation</span>
      </div>

      {formError && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-700 text-sm font-semibold rounded-xs">
          {formError}
        </div>
      )}

      <form
        onSubmit={handlePlaceOrder}
        className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
      >
        <div className="lg:col-span-7 space-y-8">
          <section className="border border-gray-200 rounded-sm p-6 bg-white">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#282C3F] mb-5 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#FF3F6C]" /> Delivery Address
              (India)
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#535766] mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={address.full_name}
                  onChange={(e) =>
                    setAddress({ ...address, full_name: e.target.value })
                  }
                  placeholder="Recipient full name"
                  className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3.5 py-2.5 text-sm outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#535766] mb-1">
                  10-Digit Mobile Number *
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  required
                  maxLength={10}
                  value={address.phone}
                  onChange={(e) =>
                    setAddress({
                      ...address,
                      phone: e.target.value.replace(/\D/g, "").slice(0, 10),
                    })
                  }
                  placeholder="9876543210"
                  className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3.5 py-2.5 text-sm outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#535766] mb-1">
                  Pincode (Auto-fills City &amp; State) *
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  maxLength={6}
                  value={address.pincode}
                  onChange={(e) => handlePincodeChange(e.target.value)}
                  placeholder="700001"
                  className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3.5 py-2.5 text-sm outline-none"
                />
                {pincodeLookupStatus.message && (
                  <p
                    className={`text-[11px] font-semibold mt-1 ${
                      pincodeLookupStatus.isError
                        ? "text-red-600"
                        : "text-[#03A685]"
                    }`}
                  >
                    {pincodeLookupStatus.message}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-[#535766] mb-1">
                  Locality / Landmark
                </label>
                <input
                  type="text"
                  value={address.locality}
                  onChange={(e) =>
                    setAddress({ ...address, locality: e.target.value })
                  }
                  placeholder="Near City Centre"
                  className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3.5 py-2.5 text-sm outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-[#535766] mb-1">
                  Address (House No., Building, Street) *
                </label>
                <input
                  type="text"
                  required
                  value={address.address_line}
                  onChange={(e) =>
                    setAddress({ ...address, address_line: e.target.value })
                  }
                  placeholder="Flat 4B, Green Residency, MG Road"
                  className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3.5 py-2.5 text-sm outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#535766] mb-1">
                  City / District *
                </label>
                <input
                  type="text"
                  required
                  value={address.city}
                  onChange={(e) =>
                    setAddress({ ...address, city: e.target.value })
                  }
                  placeholder="Kolkata"
                  className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3.5 py-2.5 text-sm outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#535766] mb-1">
                  State *
                </label>
                <select
                  value={address.state}
                  onChange={(e) =>
                    setAddress({ ...address, state: e.target.value })
                  }
                  className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3.5 py-2.5 text-sm outline-none bg-white"
                >
                  {INDIAN_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label className="flex items-center gap-2.5 mt-4 text-xs font-semibold text-[#535766] cursor-pointer">
              <input
                type="checkbox"
                checked={saveAsDefault}
                onChange={(e) => setSaveAsDefault(e.target.checked)}
                className="w-4 h-4 accent-[#FF3F6C]"
              />
              Save this address to my profile for faster future checkouts
            </label>
          </section>

          <section className="border border-gray-200 rounded-sm p-6 bg-white">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#282C3F] flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#14958F]" /> Payment Mode
              </h2>
              <span className="text-[11px] font-bold bg-[#F5F5F6] text-[#535766] px-2.5 py-1 rounded-xs">
                Razorpay Test Mode Ready
              </span>
            </div>

            <div className="space-y-3">
              <div
                onClick={() => setPaymentMethod("COD")}
                className={`p-4 border rounded-xs cursor-pointer transition-colors ${
                  paymentMethod === "COD"
                    ? "border-[#FF3F6C] bg-[#FFF0F4]/40"
                    : "border-gray-200 hover:border-gray-400"
                }`}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="payment"
                    checked={paymentMethod === "COD"}
                    onChange={() => setPaymentMethod("COD")}
                    className="accent-[#FF3F6C]"
                  />
                  <Banknote className="w-5 h-5 text-[#14958F]" />
                  <div>
                    <p className="text-sm font-bold text-[#282C3F]">
                      Cash on Delivery (Cash / UPI at Doorstep)
                    </p>
                    <p className="text-xs text-[#535766]">
                      Pay safely when your order arrives. Zero extra fee.
                    </p>
                  </div>
                </div>
              </div>

              <div
                onClick={() => setPaymentMethod("UPI")}
                className={`p-4 border rounded-xs cursor-pointer transition-colors ${
                  paymentMethod === "UPI"
                    ? "border-[#FF3F6C] bg-[#FFF0F4]/40"
                    : "border-gray-200 hover:border-gray-400"
                }`}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="payment"
                    checked={paymentMethod === "UPI"}
                    onChange={() => setPaymentMethod("UPI")}
                    className="accent-[#FF3F6C]"
                  />
                  <Smartphone className="w-5 h-5 text-[#526CD0]" />
                  <div>
                    <p className="text-sm font-bold text-[#282C3F]">
                      UPI (Google Pay / PhonePe / Paytm)
                    </p>
                    <p className="text-xs text-[#535766]">
                      Simulated instant test payment — no real money charged.
                    </p>
                  </div>
                </div>

                {paymentMethod === "UPI" && (
                  <div className="mt-3 pl-8">
                    <label className="block text-[11px] font-bold text-[#535766] mb-1">
                      Enter UPI ID (Test Mode)
                    </label>
                    <input
                      type="text"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      placeholder="success@razorpay"
                      className="w-full max-w-xs border border-gray-300 bg-white rounded-xs px-3 py-2 text-xs font-semibold outline-none focus:border-[#FF3F6C]"
                    />
                  </div>
                )}
              </div>

              <div
                onClick={() => setPaymentMethod("CARD")}
                className={`p-4 border rounded-xs cursor-pointer transition-colors ${
                  paymentMethod === "CARD"
                    ? "border-[#FF3F6C] bg-[#FFF0F4]/40"
                    : "border-gray-200 hover:border-gray-400"
                }`}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="payment"
                    checked={paymentMethod === "CARD"}
                    onChange={() => setPaymentMethod("CARD")}
                    className="accent-[#FF3F6C]"
                  />
                  <CreditCard className="w-5 h-5 text-[#FF905A]" />
                  <div>
                    <p className="text-sm font-bold text-[#282C3F]">
                      Credit / Debit Card (Test Mode)
                    </p>
                    <p className="text-xs text-[#535766]">
                      Pre-filled Razorpay test card for instant free checkout.
                    </p>
                  </div>
                </div>

                {paymentMethod === "CARD" && (
                  <div className="mt-3 pl-8 grid grid-cols-2 gap-3 max-w-sm">
                    <div className="col-span-2">
                      <input
                        type="text"
                        maxLength={19}
                        value={cardNumber}
                        onChange={(e) => setCardNumber(e.target.value)}
                        placeholder="Card Number"
                        className="w-full border border-gray-300 bg-white rounded-xs px-3 py-2 text-xs font-semibold outline-none"
                      />
                    </div>
                    <input
                      type="text"
                      maxLength={5}
                      value={cardExpiry}
                      onChange={(e) => setCardExpiry(e.target.value)}
                      placeholder="MM/YY"
                      className="border border-gray-300 bg-white rounded-xs px-3 py-2 text-xs font-semibold outline-none"
                    />
                    <input
                      type="password"
                      maxLength={4}
                      value={cardCvv}
                      onChange={(e) => setCardCvv(e.target.value)}
                      placeholder="CVV"
                      className="border border-gray-300 bg-white rounded-xs px-3 py-2 text-xs font-semibold outline-none"
                    />
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>

        <div className="lg:col-span-5 border border-gray-200 rounded-sm p-6 bg-white sticky top-24">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#535766] pb-3 border-b border-gray-200 mb-4">
            Order Summary ({cart.reduce((s, i) => s + i.quantity, 0)} Items)
          </h2>

          {distinctSellerCount > 1 && (
            <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-xs flex items-start gap-2.5 text-xs text-blue-900">
              <Store className="w-4 h-4 shrink-0 mt-0.5 text-blue-700" />
              <span>
                Your bag contains items from{" "}
                <strong>{distinctSellerCount} different sellers</strong>. They
                will ship as separate packages with individual tracking IDs (no
                extra shipping fee).
              </span>
            </div>
          )}

          <div className="space-y-3 max-h-60 overflow-y-auto pr-1 mb-5">
            {cart.map((item) => (
              <div
                key={`${item.product_id}-${item.size}`}
                className="flex items-center gap-3 text-xs"
              >
                <div className="relative w-12 h-16 rounded-xs overflow-hidden bg-gray-100 shrink-0">
                  <Image
                    src={item.product.images[0]}
                    alt={item.product.title}
                    fill
                    sizes="48px"
                    className="object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-[#282C3F] truncate">
                    {item.product.brand}
                  </p>
                  <p className="text-[#535766] truncate">
                    {item.product.title}
                  </p>
                  <p className="text-[#7E818C]">
                    Size: {item.size} × {item.quantity}
                  </p>
                </div>
                <span className="font-bold text-[#282C3F] shrink-0">
                  {formatINR(item.product.price * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          <div className="space-y-2 text-sm border-t border-gray-200 pt-4">
            <div className="flex justify-between text-[#535766]">
              <span>Total MRP</span>
              <span>{formatINR(totalMrp)}</span>
            </div>
            <div className="flex justify-between text-[#535766]">
              <span>MRP Discount</span>
              <span className="text-[#03A685] font-semibold">
                -{formatINR(Math.max(0, totalMrp - subtotal))}
              </span>
            </div>
            {couponDiscount > 0 && (
              <div className="flex justify-between text-[#535766]">
                <span>Coupon ({appliedCoupon?.code})</span>
                <span className="text-[#03A685] font-semibold">
                  -{formatINR(couponDiscount)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-[#535766]">
              <span>Shipping</span>
              <span className="font-bold text-[#03A685]">
                {shippingFee === 0 ? "FREE" : formatINR(shippingFee)}
              </span>
            </div>
            <div className="flex justify-between text-base font-extrabold text-[#282C3F] border-t border-gray-200 pt-3 mt-2">
              <span>Payable Amount</span>
              <span>{formatINR(totalAmount)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={placingOrder}
            className="w-full mt-6 py-3.5 bg-[#FF3F6C] hover:bg-[#e6325d] text-white text-sm font-extrabold uppercase tracking-wider rounded-xs shadow-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
          >
            {placingOrder ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Processing...
              </>
            ) : paymentMethod === "COD" ? (
              `Confirm COD Order • ${formatINR(totalAmount)}`
            ) : (
              `Pay ${formatINR(totalAmount)} Now`
            )}
          </button>

          <p className="text-[11px] text-[#7E818C] text-center mt-3 flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#14958F]" />
            256-bit Encrypted Checkout
          </p>
        </div>
      </form>

      {simulatingGateway && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-sm p-8 max-w-sm w-full text-center shadow-2xl">
            <Loader2 className="w-10 h-10 text-[#FF3F6C] animate-spin mx-auto mb-4" />
            <h3 className="text-base font-extrabold text-[#282C3F]">
              Verifying {paymentMethod} Payment...
            </h3>
            <p className="text-xs text-[#535766] mt-1.5">
              Razorpay Test Mode Gateway • Amount {formatINR(totalAmount)}
            </p>
            <div className="mt-4 inline-flex items-center gap-1.5 text-[11px] text-[#03A685] font-bold">
              <CheckCircle2 className="w-4 h-4" /> Instant Test Authorization
            </div>
          </div>
        </div>
      )}
    </div>
  );
}