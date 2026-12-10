"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  User,
  Mail,
  ShieldAlert,
  Trash2,
  Package,
  Heart,
  Store,
  Loader2,
  MapPin,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { STORE_NAME } from "@/lib/utils";

export default function AccountPage() {
  const router = useRouter();
  const { user, profile, authLoading, showToast } = useStore();

  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/auth?redirect=/account");
    }
  }, [authLoading, user, router]);

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (confirmText.trim().toUpperCase() !== "DELETE") {
      setErrorMsg('Please type "DELETE" in capital letters to confirm.');
      return;
    }

    const ok = window.confirm(
      `Permanently delete your ${STORE_NAME} account (${user?.email})? This cannot be undone.`
    );
    if (!ok) return;

    setDeleting(true);
    try {
      const res = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation: "DELETE" }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not delete your account.");
        setDeleting(false);
        return;
      }

      showToast("Your account has been permanently deleted.", "info");
      window.location.href = "/";
    } catch {
      setErrorMsg("Network error. Please try again.");
      setDeleting(false);
    }
  };

  if (authLoading || !user) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center text-sm text-gray-500">
        Loading your account...
      </div>
    );
  }

  const isAdmin = profile?.role === "admin";
  const isSeller = profile?.role === "seller";

  return (
    <div className="max-w-3xl mx-auto px-4 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="border-b border-gray-200 pb-4">
        <h1 className="text-xl sm:text-2xl font-extrabold text-[#282C3F]">
          My Account &amp; Settings
        </h1>
        <p className="text-xs sm:text-sm text-[#535766] mt-0.5">
          Manage your profile information and account privacy
        </p>
      </div>

      {/* Profile Info Card */}
      <div className="bg-white border border-gray-200 rounded-sm p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-full bg-[#FFF0F4] text-[#FF3F6C] flex items-center justify-center font-extrabold text-lg">
              {(profile?.full_name || user.email || "U")
                .charAt(0)
                .toUpperCase()}
            </div>
            <div>
              <p className="text-base font-extrabold text-[#282C3F] flex items-center gap-2">
                <User className="w-4 h-4 text-[#7E818C]" />
                {profile?.full_name || "Vastra Shopper"}
              </p>
              <p className="text-xs text-[#535766] flex items-center gap-1.5 mt-0.5">
                <Mail className="w-3.5 h-3.5 text-[#7E818C]" />
                {user.email}
              </p>
            </div>
          </div>

          <span
            className={`px-3 py-1 rounded-xs text-[11px] font-extrabold uppercase ${
              isAdmin
                ? "bg-pink-50 text-[#FF3F6C]"
                : isSeller
                ? "bg-emerald-50 text-[#03A685]"
                : "bg-gray-100 text-[#535766]"
            }`}
          >
            {isAdmin
              ? "Super Admin"
              : isSeller
              ? "Shopkeeper (Seller)"
              : "Customer"}
          </span>
        </div>

        {profile?.default_address && (
          <div className="pt-4 border-t border-gray-100 text-xs text-[#535766] space-y-1">
            <p className="font-extrabold uppercase text-[#282C3F] flex items-center gap-1.5 mb-1">
              <MapPin className="w-3.5 h-3.5 text-[#FF3F6C]" /> Saved Delivery
              Address
            </p>
            <p className="font-semibold text-[#282C3F]">
              {profile.default_address.full_name} (+91{" "}
              {profile.default_address.phone})
            </p>
            <p>
              {profile.default_address.address_line}
              {profile.default_address.locality
                ? `, ${profile.default_address.locality}`
                : ""}
              , {profile.default_address.city}, {profile.default_address.state}{" "}
              - {profile.default_address.pincode}
            </p>
          </div>
        )}

        {/* Quick Links */}
        <div className="pt-4 border-t border-gray-100 flex flex-wrap gap-3">
          <Link
            href="/orders"
            className="inline-flex items-center gap-1.5 px-4 py-2 border border-gray-300 hover:border-[#282C3F] text-xs font-extrabold uppercase text-[#282C3F] rounded-xs"
          >
            <Package className="w-3.5 h-3.5" /> My Orders
          </Link>
          <Link
            href="/wishlist"
            className="inline-flex items-center gap-1.5 px-4 py-2 border border-gray-300 hover:border-[#282C3F] text-xs font-extrabold uppercase text-[#282C3F] rounded-xs"
          >
            <Heart className="w-3.5 h-3.5" /> Wishlist
          </Link>
          {(isAdmin || isSeller) && (
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#FF3F6C] text-[#FF3F6C] hover:bg-[#FFF0F4] text-xs font-extrabold uppercase rounded-xs"
            >
              <Store className="w-3.5 h-3.5" />{" "}
              {isAdmin ? "Admin Dashboard" : "Seller Panel"}
            </Link>
          )}
        </div>
      </div>

      {/* Danger Zone: Delete My Account */}
      <div className="bg-white border border-red-200 rounded-sm p-6 space-y-4">
        <div className="flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-red-700">
              Danger Zone — Delete Account
            </h2>
            <p className="text-xs text-[#535766] mt-1 leading-relaxed">
              Deleting your account permanently removes your login credentials,
              saved address, shopping bag, wishlist
              {isSeller ? ", store profile, and listed products" : ""}. Past
              invoice records are retained for legal &amp; tax compliance. This
              action cannot be undone.
            </p>
          </div>
        </div>

        {isAdmin ? (
          <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xs text-xs text-amber-900 font-semibold">
            Super Admin accounts cannot be self-deleted to prevent locking out
            your marketplace.
          </div>
        ) : (
          <form onSubmit={handleDeleteAccount} className="space-y-3 pt-2">
            {errorMsg && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs font-semibold rounded-xs">
                {errorMsg}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-[#535766] mb-1.5">
                Type <strong className="text-red-700">DELETE</strong> below to
                permanently delete your account:
              </label>
              <input
                type="text"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder="Type DELETE"
                className="w-full max-w-xs border border-red-300 focus:border-red-600 rounded-xs px-3 py-2 text-sm font-bold uppercase outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={deleting || confirmText.trim().toUpperCase() !== "DELETE"}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold uppercase tracking-wider rounded-xs disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
            >
              {deleting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Trash2 className="w-4 h-4" />
              )}
              Permanently Delete My Account
            </button>
          </form>
        )}
      </div>
    </div>
  );
}