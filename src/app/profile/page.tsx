"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  User,
  Package,
  Heart,
  MapPin,
  LogOut,
  Shield,
  Save,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useStore } from "@/context/StoreContext";
import { ShippingAddress } from "@/types";

const INDIAN_STATES = [
  "Andhra Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Delhi",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Tamil Nadu",
  "Telangana",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  "Other State / UT",
];

export default function ProfilePage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const { user, profile, authLoading, refreshProfile, signOut, showToast } =
    useStore();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState<ShippingAddress>({
    full_name: "",
    phone: "",
    pincode: "",
    address_line: "",
    locality: "",
    city: "",
    state: "West Bengal",
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/auth?redirect=/profile");
    }
  }, [authLoading, user, router]);

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name || "");
      setPhone(profile.phone || "");
      if (profile.default_address) {
        setAddress(profile.default_address);
      } else {
        setAddress((prev) => ({
          ...prev,
          full_name: profile.full_name || "",
          phone: profile.phone || "",
        }));
      }
    }
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);

    const cleanedAddress: ShippingAddress = {
      ...address,
      full_name: address.full_name.trim() || fullName.trim(),
      phone: address.phone.trim() || phone.trim(),
    };

    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: fullName.trim(),
        phone: phone.trim(),
        default_address: cleanedAddress,
        updated_at: new Date().toISOString(),
      })
      .eq("id", user.id);

    setSaving(false);

    if (error) {
      showToast("Failed to update profile. Please try again.", "error");
      return;
    }

    await refreshProfile();
    showToast("Profile & default address saved!");
  };

  if (authLoading || !user) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center text-sm text-gray-500">
        Loading your profile...
      </div>
    );
  }

  return (
    <div className="max-w-[1140px] mx-auto px-4 lg:px-8 py-8">
      <div className="border-b border-gray-200 pb-4 mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#282C3F]">
            My Account
          </h1>
          <p className="text-xs sm:text-sm text-[#535766] mt-0.5">
            {user.email}
            {profile?.role === "admin" && (
              <span className="ml-2 inline-flex items-center gap-1 px-2 py-0.5 bg-[#FFF0F4] text-[#FF3F6C] text-[11px] font-extrabold uppercase rounded-xs">
                <Shield className="w-3 h-3" /> Admin
              </span>
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={async () => {
            await signOut();
            router.push("/");
          }}
          className="inline-flex items-center gap-2 px-4 py-2 border border-gray-300 hover:border-red-500 hover:text-red-600 text-xs font-extrabold uppercase tracking-wider rounded-xs transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" /> Logout
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Navigation Card */}
        <aside className="lg:col-span-3 space-y-2">
          <Link
            href="/profile"
            className="flex items-center gap-3 px-4 py-3 bg-[#FFF0F4] text-[#FF3F6C] font-bold text-sm rounded-xs border-l-4 border-[#FF3F6C]"
          >
            <User className="w-4 h-4" /> Profile &amp; Address
          </Link>
          <Link
            href="/orders"
            className="flex items-center gap-3 px-4 py-3 text-[#535766] hover:bg-gray-50 hover:text-[#282C3F] font-semibold text-sm rounded-xs"
          >
            <Package className="w-4 h-4" /> My Orders
          </Link>
          <Link
            href="/wishlist"
            className="flex items-center gap-3 px-4 py-3 text-[#535766] hover:bg-gray-50 hover:text-[#282C3F] font-semibold text-sm rounded-xs"
          >
            <Heart className="w-4 h-4" /> Saved Wishlist
          </Link>
          {profile?.role === "admin" && (
            <Link
              href="/admin"
              className="flex items-center gap-3 px-4 py-3 text-[#282C3F] bg-gray-100 hover:bg-gray-200 font-bold text-sm rounded-xs"
            >
              <Shield className="w-4 h-4 text-[#FF3F6C]" /> Admin Dashboard
            </Link>
          )}
        </aside>

        {/* Right Edit Form */}
        <div className="lg:col-span-9">
          <form
            onSubmit={handleSave}
            className="border border-gray-200 rounded-sm p-6 sm:p-8 space-y-8 bg-white"
          >
            {/* Personal Info */}
            <div>
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#282C3F] pb-3 border-b border-gray-200 mb-5">
                Personal Details
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#535766] mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3.5 py-2.5 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#535766] mb-1.5">
                    10-Digit Mobile Number
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={phone}
                    onChange={(e) =>
                      setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
                    }
                    placeholder="9876543210"
                    className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3.5 py-2.5 text-sm outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Saved Indian Shipping Address */}
            <div>
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#282C3F] pb-3 border-b border-gray-200 mb-5 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#FF3F6C]" /> Default Shipping
                Address
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#535766] mb-1.5">
                    Receiver Name
                  </label>
                  <input
                    type="text"
                    value={address.full_name}
                    onChange={(e) =>
                      setAddress({ ...address, full_name: e.target.value })
                    }
                    placeholder="Full name"
                    className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3.5 py-2.5 text-sm outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#535766] mb-1.5">
                    Pincode (6 Digits)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={address.pincode}
                    onChange={(e) =>
                      setAddress({
                        ...address,
                        pincode: e.target.value.replace(/\D/g, "").slice(0, 6),
                      })
                    }
                    placeholder="700001"
                    className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3.5 py-2.5 text-sm outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#535766] mb-1.5">
                    House No., Building, Street
                  </label>
                  <input
                    type="text"
                    value={address.address_line}
                    onChange={(e) =>
                      setAddress({ ...address, address_line: e.target.value })
                    }
                    placeholder="Flat 4B, Park Street"
                    className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3.5 py-2.5 text-sm outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#535766] mb-1.5">
                    Locality / Area
                  </label>
                  <input
                    type="text"
                    value={address.locality}
                    onChange={(e) =>
                      setAddress({ ...address, locality: e.target.value })
                    }
                    placeholder="Salt Lake Sector V"
                    className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3.5 py-2.5 text-sm outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#535766] mb-1.5">
                    City / District
                  </label>
                  <input
                    type="text"
                    value={address.city}
                    onChange={(e) =>
                      setAddress({ ...address, city: e.target.value })
                    }
                    placeholder="Kolkata"
                    className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3.5 py-2.5 text-sm outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#535766] mb-1.5">
                    State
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
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-7 py-3 bg-[#FF3F6C] hover:bg-[#e6325d] text-white text-xs font-extrabold uppercase tracking-wider rounded-xs transition-colors disabled:opacity-60 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? "Saving Changes..." : "Save Profile"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}