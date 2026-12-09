"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  Store,
  CheckCircle2,
  Clock,
  XCircle,
  TrendingUp,
  ShieldCheck,
  Truck,
  ArrowRight,
  Loader2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useStore } from "@/context/StoreContext";
import { SellerApplication } from "@/types";
import { STORE_NAME } from "@/lib/utils";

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

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

export default function SellOnVastraPage() {
  const supabase = useMemo(() => createClient(), []);
  const { user, profile, authLoading, showToast } = useStore();

  const [existingApp, setExistingApp] = useState<SellerApplication | null>(
    null
  );
  const [loadingApp, setLoadingApp] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [pinHint, setPinHint] = useState("");

  const [shopName, setShopName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [phone, setPhone] = useState("");
  const [pincode, setPincode] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("West Bengal");
  const [gstin, setGstin] = useState("");
  const [businessNote, setBusinessNote] = useState("");

  const isAlreadySellerOrAdmin =
    profile?.role === "seller" || profile?.role === "admin";

  useEffect(() => {
    const loadExisting = async () => {
      if (!user) {
        setLoadingApp(false);
        return;
      }

      setLoadingApp(true);
      const { data } = await supabase
        .from("seller_applications")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();

      if (data) {
        const app = data as SellerApplication;
        setExistingApp(app);
        setShopName(app.shop_name);
        setOwnerName(app.owner_name);
        setPhone(app.phone);
        setPincode(app.pincode || "");
        setCity(app.city);
        setStateName(app.state || "West Bengal");
        setGstin(app.gstin || "");
        setBusinessNote(app.business_note || "");
      } else if (profile) {
        setOwnerName(profile.full_name || "");
        setPhone(profile.phone || "");
      }
      setLoadingApp(false);
    };

    if (!authLoading) {
      loadExisting();
    }
  }, [user, profile, authLoading, supabase]);

  const handlePincodeChange = async (rawPin: string) => {
    const pin = rawPin.replace(/\D/g, "").slice(0, 6);
    setPincode(pin);
    if (pin.length < 6) {
      setPinHint("");
      return;
    }

    setPinHint("Looking up city & state...");
    try {
      const res = await fetch(`/api/pincode?pin=${pin}`);
      const data = await res.json();
      if (data.valid && (data.city || data.state)) {
        if (data.city) setCity(data.city);
        if (data.state && INDIAN_STATES.includes(data.state)) {
          setStateName(data.state);
        }
        setPinHint(`Verified: ${data.city}, ${data.state}`);
      } else {
        setPinHint("Pincode not found — enter city & state manually.");
      }
    } catch {
      setPinHint("");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setErrorMsg("");

    const cleanPhone = phone.trim();
    const cleanPin = pincode.trim();
    const cleanGstin = gstin.trim().toUpperCase();

    if (shopName.trim().length < 2) {
      setErrorMsg("Please enter your shop or brand name.");
      return;
    }
    if (ownerName.trim().length < 2) {
      setErrorMsg("Please enter the owner full name.");
      return;
    }
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      setErrorMsg("Please enter a valid 10-digit Indian mobile number.");
      return;
    }
    if (!/^[1-9]\d{5}$/.test(cleanPin)) {
      setErrorMsg("Please enter a valid 6-digit Indian pincode.");
      return;
    }
    if (city.trim().length < 2) {
      setErrorMsg("Please enter your city.");
      return;
    }
    if (cleanGstin && !GSTIN_REGEX.test(cleanGstin)) {
      setErrorMsg(
        "Invalid GSTIN format (15 characters, e.g., 19ABCDE1234F1Z5). Leave blank if unregistered."
      );
      return;
    }

    setSubmitting(true);
    const payload = {
      shop_name: shopName.trim(),
      owner_name: ownerName.trim(),
      phone: cleanPhone,
      pincode: cleanPin,
      city: city.trim(),
      state: stateName,
      gstin: cleanGstin,
      business_note: businessNote.trim(),
      status: "pending" as const,
      updated_at: new Date().toISOString(),
    };

    const query =
      existingApp && existingApp.status === "rejected"
        ? supabase
            .from("seller_applications")
            .update(payload)
            .eq("id", existingApp.id)
            .select("*")
            .single()
        : supabase
            .from("seller_applications")
            .insert({ user_id: user.id, ...payload })
            .select("*")
            .single();

    const { data, error } = await query;
    setSubmitting(false);

    if (error || !data) {
      setErrorMsg(
        error?.message || "Could not submit your application. Please try again."
      );
      return;
    }

    setExistingApp(data as SellerApplication);
    showToast("Shopkeeper application submitted for review!");
  };

  return (
    <div className="pb-16">
      {/* Hero Section */}
      <section className="bg-gradient-to-r from-[#282C3F] via-[#3A2742] to-[#FF3F6C] text-white py-14 px-4">
        <div className="max-w-[1160px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-1.5 bg-white/15 px-3 py-1 rounded-xs text-[11px] font-extrabold uppercase tracking-widest mb-4">
              <Store className="w-3.5 h-3.5" /> {STORE_NAME} Seller Hub
            </span>
            <h1 className="text-3xl sm:text-5xl font-extrabold leading-tight">
              Grow Your Clothing Shop Across India
            </h1>
            <p className="text-sm sm:text-base text-white/90 mt-3 max-w-xl leading-relaxed">
              List unlimited apparel, footwear, and ethnic collections for ₹0
              monthly fee. Pay only a flat 10% platform commission when an order
              is delivered.
            </p>
          </div>

          <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-3">
            <div className="bg-white/10 backdrop-blur-xs border border-white/20 rounded-sm p-4 flex items-center gap-3">
              <TrendingUp className="w-6 h-6 text-[#FFD1DC] shrink-0" />
              <div className="text-xs">
                <p className="font-extrabold text-sm">₹0 Listing Fee</p>
                <p className="text-white/80">
                  No subscription — only 10% on delivered orders
                </p>
              </div>
            </div>
            <div className="bg-white/10 backdrop-blur-xs border border-white/20 rounded-sm p-4 flex items-center gap-3">
              <Truck className="w-6 h-6 text-[#FFD1DC] shrink-0" />
              <div className="text-xs">
                <p className="font-extrabold text-sm">Independent Dispatch</p>
                <p className="text-white/80">
                  Auto-split orders, packing labels &amp; courier AWB tracking
                </p>
              </div>
            </div>
            <div className="bg-white/10 backdrop-blur-xs border border-white/20 rounded-sm p-4 flex items-center gap-3">
              <ShieldCheck className="w-6 h-6 text-[#FFD1DC] shrink-0" />
              <div className="text-xs">
                <p className="font-extrabold text-sm">Direct UPI / Bank Payouts</p>
                <p className="text-white/80">
                  Transparent payout ledger with UTR settlement tracking
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Onboarding Card */}
      <section className="max-w-3xl mx-auto px-4 -mt-6">
        <div className="bg-white border border-gray-200 rounded-sm shadow-xl p-6 sm:p-8">
          {authLoading || loadingApp ? (
            <div className="py-12 text-center text-sm text-gray-500">
              Checking your seller status...
            </div>
          ) : !user ? (
            <div className="py-10 text-center">
              <Store className="w-12 h-12 text-[#FF3F6C] mx-auto mb-3" />
              <h2 className="text-xl font-extrabold text-[#282C3F]">
                Sign In to Apply as a Shopkeeper
              </h2>
              <p className="text-sm text-[#535766] mt-1.5 max-w-md mx-auto">
                Create a free {STORE_NAME} account or sign in first so we can
                link your shop dashboard to your email.
              </p>
              <Link
                href="/auth?redirect=/sell"
                className="inline-flex items-center gap-2 mt-6 px-7 py-3 bg-[#FF3F6C] hover:bg-[#e6325d] text-white text-xs font-extrabold uppercase tracking-wider rounded-xs"
              >
                Login / Sign Up to Apply <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          ) : isAlreadySellerOrAdmin ? (
            <div className="py-10 text-center">
              <CheckCircle2 className="w-12 h-12 text-[#14958F] mx-auto mb-3" />
              <h2 className="text-xl font-extrabold text-[#282C3F]">
                Your Seller Account is Active!
              </h2>
              <p className="text-sm text-[#535766] mt-1.5">
                Signed in as <strong>{user.email}</strong> (
                {profile?.role === "admin"
                  ? "Super Admin"
                  : "Verified Shopkeeper"}
                ). Start listing products, managing orders, and updating your
                payout details.
              </p>
              <Link
                href="/admin"
                className="inline-flex items-center gap-2 mt-6 px-7 py-3 bg-[#FF3F6C] hover:bg-[#e6325d] text-white text-xs font-extrabold uppercase tracking-wider rounded-xs"
              >
                Open Seller Dashboard <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          ) : existingApp && existingApp.status === "pending" ? (
            <div className="py-8 text-center">
              <Clock className="w-12 h-12 text-amber-500 mx-auto mb-3" />
              <h2 className="text-xl font-extrabold text-[#282C3F]">
                Application Under Review
              </h2>
              <p className="text-sm text-[#535766] mt-1.5 max-w-lg mx-auto">
                We received your shopkeeper application for{" "}
                <strong>{existingApp.shop_name}</strong> ({existingApp.city},{" "}
                {existingApp.state}). Our team will verify your details and
                unlock your Seller Panel shortly.
              </p>
              <div className="mt-6 p-4 bg-[#FAFBFC] border border-gray-200 rounded-xs text-left text-xs text-[#535766] max-w-md mx-auto space-y-1.5">
                <p>
                  <strong>Shop Name:</strong> {existingApp.shop_name}
                </p>
                <p>
                  <strong>Owner:</strong> {existingApp.owner_name}
                </p>
                <p>
                  <strong>Mobile:</strong> +91 {existingApp.phone}
                </p>
                <p>
                  <strong>Location:</strong> {existingApp.city},{" "}
                  {existingApp.state} - {existingApp.pincode}
                </p>
                {existingApp.gstin && (
                  <p>
                    <strong>GSTIN:</strong> {existingApp.gstin}
                  </p>
                )}
              </div>
            </div>
          ) : existingApp && existingApp.status === "approved" ? (
            <div className="py-8 text-center">
              <CheckCircle2 className="w-12 h-12 text-[#14958F] mx-auto mb-3" />
              <h2 className="text-xl font-extrabold text-[#282C3F]">
                Application Approved!
              </h2>
              <p className="text-sm text-[#535766] mt-1.5">
                Refresh the page to activate your new Seller Dashboard access.
              </p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="mt-5 px-6 py-2.5 bg-[#FF3F6C] text-white text-xs font-extrabold uppercase tracking-wider rounded-xs cursor-pointer"
              >
                Refresh &amp; Open Dashboard
              </button>
            </div>
          ) : (
            <div>
              {existingApp && existingApp.status === "rejected" && (
                <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xs flex items-start gap-2.5 text-xs text-red-800">
                  <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-extrabold">
                      Your previous application was not approved.
                    </p>
                    <p className="mt-0.5">
                      Please review and update your shop information below to
                      re-apply.
                    </p>
                  </div>
                </div>
              )}

              <div className="pb-4 border-b border-gray-200 mb-6">
                <h2 className="text-lg sm:text-xl font-extrabold text-[#282C3F]">
                  Shopkeeper Registration Form
                </h2>
                <p className="text-xs text-[#535766] mt-0.5">
                  Applying with account: <strong>{user.email}</strong>
                </p>
              </div>

              {errorMsg && (
                <div className="mb-5 p-3 bg-red-50 border border-red-200 text-red-700 text-xs font-semibold rounded-xs">
                  {errorMsg}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-[#535766] mb-1">
                      Shop / Boutique Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={shopName}
                      onChange={(e) => setShopName(e.target.value)}
                      placeholder="e.g., Bengal Looms & Fashion"
                      className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3.5 py-2.5 text-sm outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#535766] mb-1">
                      Owner Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={ownerName}
                      onChange={(e) => setOwnerName(e.target.value)}
                      placeholder="Full name"
                      className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3.5 py-2.5 text-sm outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#535766] mb-1">
                      10-Digit Business Mobile *
                    </label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      required
                      maxLength={10}
                      value={phone}
                      onChange={(e) =>
                        setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
                      }
                      placeholder="9876543210"
                      className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3.5 py-2.5 text-sm outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#535766] mb-1">
                      Shop Pincode *
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      maxLength={6}
                      value={pincode}
                      onChange={(e) => handlePincodeChange(e.target.value)}
                      placeholder="700001"
                      className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3.5 py-2.5 text-sm outline-none"
                    />
                    {pinHint && (
                      <p className="text-[11px] font-semibold text-[#03A685] mt-1">
                        {pinHint}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#535766] mb-1">
                      City / District *
                    </label>
                    <input
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Kolkata"
                      className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3.5 py-2.5 text-sm outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#535766] mb-1">
                      State *
                    </label>
                    <select
                      value={stateName}
                      onChange={(e) => setStateName(e.target.value)}
                      className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3.5 py-2.5 text-sm bg-white outline-none"
                    >
                      {INDIAN_STATES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-[#535766] mb-1">
                      GSTIN (Optional — 15 characters, if registered)
                    </label>
                    <input
                      type="text"
                      maxLength={15}
                      value={gstin}
                      onChange={(e) =>
                        setGstin(
                          e.target.value
                            .toUpperCase()
                            .replace(/[^A-Z0-9]/g, "")
                            .slice(0, 15)
                        )
                      }
                      placeholder="e.g., 19ABCDE1234F1Z5"
                      className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3.5 py-2.5 text-sm uppercase outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-[#535766] mb-1">
                      What products do you plan to sell?
                    </label>
                    <textarea
                      rows={3}
                      value={businessNote}
                      onChange={(e) => setBusinessNote(e.target.value)}
                      placeholder="e.g., Handloom cotton sarees, men's casual shirts, ethnic kurtas..."
                      className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs p-3 text-sm outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full sm:w-auto px-8 py-3 bg-[#FF3F6C] hover:bg-[#e6325d] text-white text-xs font-extrabold uppercase tracking-wider rounded-xs inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  {existingApp?.status === "rejected"
                    ? "Resubmit Application"
                    : "Submit Shopkeeper Application"}
                </button>
              </form>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}