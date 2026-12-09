"use client";

import React, { useState, useEffect, useMemo } from "react";
import { Building2, Landmark, Save, Loader2, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { SellerStore } from "@/types";
import { useStore } from "@/context/StoreContext";

interface SellerStoreSettingsTabProps {
  store: SellerStore | null;
  onSaved: (updated: SellerStore) => void;
}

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
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;

export default function SellerStoreSettingsTab({
  store,
  onSaved,
}: SellerStoreSettingsTabProps) {
  const supabase = useMemo(() => createClient(), []);
  const { user, showToast } = useStore();

  const [shopName, setShopName] = useState(store?.shop_name || "");
  const [phone, setPhone] = useState(store?.phone || "");
  const [pickupAddress, setPickupAddress] = useState(
    store?.pickup_address || ""
  );
  const [pincode, setPincode] = useState(store?.pincode || "");
  const [city, setCity] = useState(store?.city || "");
  const [stateName, setStateName] = useState(store?.state || "West Bengal");
  const [gstin, setGstin] = useState(store?.gstin || "");
  const [upiId, setUpiId] = useState(store?.upi_id || "");
  const [bankAccountName, setBankAccountName] = useState(
    store?.bank_account_name || ""
  );
  const [bankAccountNumber, setBankAccountNumber] = useState(
    store?.bank_account_number || ""
  );
  const [bankIfsc, setBankIfsc] = useState(store?.bank_ifsc || "");

  const [pinMsg, setPinMsg] = useState("");
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (store) {
      setShopName(store.shop_name || "");
      setPhone(store.phone || "");
      setPickupAddress(store.pickup_address || "");
      setPincode(store.pincode || "");
      setCity(store.city || "");
      setStateName(store.state || "West Bengal");
      setGstin(store.gstin || "");
      setUpiId(store.upi_id || "");
      setBankAccountName(store.bank_account_name || "");
      setBankAccountNumber(store.bank_account_number || "");
      setBankIfsc(store.bank_ifsc || "");
    }
  }, [store]);

  const handlePincodeChange = async (rawPin: string) => {
    const pin = rawPin.replace(/\D/g, "").slice(0, 6);
    setPincode(pin);
    if (pin.length < 6) {
      setPinMsg("");
      return;
    }

    try {
      const res = await fetch(`/api/pincode?pin=${pin}`);
      const data = await res.json();
      if (data.valid && (data.city || data.state)) {
        if (data.city) setCity(data.city);
        if (data.state && INDIAN_STATES.includes(data.state)) {
          setStateName(data.state);
        }
        setPinMsg(`Verified: ${data.city}, ${data.state}`);
      } else {
        setPinMsg("");
      }
    } catch {
      setPinMsg("");
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setErrorMsg("");

    const cleanGstin = gstin.trim().toUpperCase();
    const cleanIfsc = bankIfsc.trim().toUpperCase();
    const cleanUpi = upiId.trim();

    if (shopName.trim().length < 2) {
      setErrorMsg("Please enter your shop or store name.");
      return;
    }
    if (phone.trim() && !/^[6-9]\d{9}$/.test(phone.trim())) {
      setErrorMsg("Enter a valid 10-digit Indian mobile number.");
      return;
    }
    if (cleanGstin && !GSTIN_REGEX.test(cleanGstin)) {
      setErrorMsg(
        "Invalid GSTIN format (15 characters, e.g., 19ABCDE1234F1Z5)."
      );
      return;
    }
    if (cleanUpi && !cleanUpi.includes("@")) {
      setErrorMsg("Enter a valid UPI ID (e.g., myshop@okhdfcbank).");
      return;
    }
    if (cleanIfsc && !IFSC_REGEX.test(cleanIfsc)) {
      setErrorMsg("Invalid IFSC code (11 characters, e.g., SBIN0001234).");
      return;
    }

    setSaving(true);
    const { data, error } = await supabase
      .from("seller_stores")
      .upsert(
        {
          seller_id: user.id,
          shop_name: shopName.trim(),
          phone: phone.trim(),
          pickup_address: pickupAddress.trim(),
          pincode: pincode.trim(),
          city: city.trim(),
          state: stateName,
          gstin: cleanGstin,
          upi_id: cleanUpi,
          bank_account_name: bankAccountName.trim(),
          bank_account_number: bankAccountNumber.trim(),
          bank_ifsc: cleanIfsc,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "seller_id" }
      )
      .select("*")
      .single();

    setSaving(false);

    if (error || !data) {
      setErrorMsg(error?.message || "Failed to save store profile.");
      return;
    }

    onSaved(data as SellerStore);
    showToast("Store profile & payout details saved!");
  };

  return (
    <form
      onSubmit={handleSave}
      className="max-w-4xl border border-gray-200 rounded-sm bg-white p-6 sm:p-8 space-y-8"
    >
      {errorMsg && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs font-semibold rounded-xs">
          {errorMsg}
        </div>
      )}

      {/* Business & Pickup Details */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-gray-200 mb-5">
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#282C3F] flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#FF3F6C]" /> Shop &amp; Pickup
            Address
          </h2>
          <span className="text-xs font-bold bg-[#FAFBFC] border border-gray-200 px-3 py-1 rounded-xs text-[#535766]">
            Platform Commission:{" "}
            <strong className="text-[#282C3F]">
              {store?.commission_percent ?? 10}%
            </strong>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-[#535766] mb-1">
              Shop / Brand Name *
            </label>
            <input
              type="text"
              required
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              placeholder="e.g., Vastra Studio Kolkata"
              className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3.5 py-2.5 text-sm outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#535766] mb-1">
              Business Phone (10 Digits)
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

          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-[#535766] mb-1">
              Warehouse / Shop Pickup Address
            </label>
            <input
              type="text"
              value={pickupAddress}
              onChange={(e) => setPickupAddress(e.target.value)}
              placeholder="Shop 12, Ground Floor, New Market Complex"
              className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3.5 py-2.5 text-sm outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#535766] mb-1">
              Pickup Pincode
            </label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={pincode}
              onChange={(e) => handlePincodeChange(e.target.value)}
              placeholder="700001"
              className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3.5 py-2.5 text-sm outline-none"
            />
            {pinMsg && (
              <p className="text-[11px] text-[#03A685] font-semibold mt-1">
                {pinMsg}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-[#535766] mb-1">
              City / District
            </label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Kolkata"
              className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3.5 py-2.5 text-sm outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#535766] mb-1">
              State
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

          <div>
            <label className="block text-xs font-bold text-[#535766] mb-1">
              GSTIN (Optional)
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
              placeholder="19ABCDE1234F1Z5"
              className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3.5 py-2.5 text-sm uppercase outline-none"
            />
          </div>
        </div>
      </div>

      {/* Bank & UPI Settlement Details */}
      <div>
        <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#282C3F] pb-3 border-b border-gray-200 mb-5 flex items-center gap-2">
          <Landmark className="w-4 h-4 text-[#14958F]" /> Payout Details (UPI /
          Bank Transfer)
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-[#535766] mb-1">
              UPI ID (Fastest Settlement)
            </label>
            <input
              type="text"
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              placeholder="e.g., myshop@okhdfcbank or 9876543210@ybl"
              className="w-full max-w-md border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3.5 py-2.5 text-sm outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#535766] mb-1">
              Account Holder Name
            </label>
            <input
              type="text"
              value={bankAccountName}
              onChange={(e) => setBankAccountName(e.target.value)}
              placeholder="As per bank passbook"
              className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3.5 py-2.5 text-sm outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#535766] mb-1">
              Bank Account Number
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={bankAccountNumber}
              onChange={(e) =>
                setBankAccountNumber(e.target.value.replace(/\D/g, ""))
              }
              placeholder="Enter account number"
              className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3.5 py-2.5 text-sm outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#535766] mb-1">
              IFSC Code (11 Characters)
            </label>
            <input
              type="text"
              maxLength={11}
              value={bankIfsc}
              onChange={(e) =>
                setBankIfsc(
                  e.target.value
                    .toUpperCase()
                    .replace(/[^A-Z0-9]/g, "")
                    .slice(0, 11)
                )
              }
              placeholder="e.g., SBIN0001234"
              className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3.5 py-2.5 text-sm uppercase outline-none"
            />
          </div>
        </div>

        <p className="text-[11px] text-[#7E818C] mt-3 flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-[#14958F]" />
          Your payout details are visible only to you and the platform
          administrator for order settlements.
        </p>
      </div>

      <button
        type="submit"
        disabled={saving}
        className="inline-flex items-center gap-2 px-7 py-3 bg-[#FF3F6C] hover:bg-[#e6325d] text-white text-xs font-extrabold uppercase tracking-wider rounded-xs disabled:opacity-60 cursor-pointer"
      >
        {saving ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Save className="w-4 h-4" />
        )}
        Save Store Profile
      </button>
    </form>
  );
}