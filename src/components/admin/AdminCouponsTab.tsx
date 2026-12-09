"use client";

import React, { useState, useMemo } from "react";
import { Tag, Plus, Trash2, Power, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Coupon } from "@/types";
import { formatINR } from "@/lib/utils";
import { useStore } from "@/context/StoreContext";

interface AdminCouponsTabProps {
  coupons: Coupon[];
  onCouponsChanged: (next: Coupon[]) => void;
}

export default function AdminCouponsTab({
  coupons,
  onCouponsChanged,
}: AdminCouponsTabProps) {
  const supabase = useMemo(() => createClient(), []);
  const { showToast } = useStore();

  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState<"percentage" | "flat">(
    "percentage"
  );
  const [discountValue, setDiscountValue] = useState("");
  const [minOrderAmount, setMinOrderAmount] = useState("499");
  const [maxDiscount, setMaxDiscount] = useState("500");
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState("");

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    const cleanCode = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    const val = Number(discountValue);
    const minOrder = Math.max(0, Number(minOrderAmount) || 0);
    const maxCap = maxDiscount.trim() ? Number(maxDiscount) : null;

    if (cleanCode.length < 3) {
      setErrorMsg("Coupon code must be at least 3 letters/numbers.");
      return;
    }
    if (!val || val <= 0) {
      setErrorMsg("Discount value must be greater than 0.");
      return;
    }
    if (discountType === "percentage" && val > 90) {
      setErrorMsg("Percentage discount cannot exceed 90%.");
      return;
    }

    setCreating(true);
    const { data, error } = await supabase
      .from("coupons")
      .insert({
        code: cleanCode,
        discount_type: discountType,
        discount_value: Math.round(val),
        min_order_amount: Math.round(minOrder),
        max_discount:
          discountType === "flat"
            ? Math.round(val)
            : maxCap && maxCap > 0
            ? Math.round(maxCap)
            : null,
        is_active: true,
      })
      .select("*")
      .single();
    setCreating(false);

    if (error || !data) {
      setErrorMsg(
        error?.message?.includes("duplicate")
          ? `Coupon "${cleanCode}" already exists.`
          : error?.message || "Failed to create coupon."
      );
      return;
    }

    onCouponsChanged([data as Coupon, ...coupons]);
    setCode("");
    setDiscountValue("");
    showToast(`Promo code ${cleanCode} is now live!`);
  };

  const handleToggleActive = async (coupon: Coupon) => {
    setBusyId(coupon.id);
    const nextState = !coupon.is_active;
    const { error } = await supabase
      .from("coupons")
      .update({ is_active: nextState })
      .eq("id", coupon.id);
    setBusyId(null);

    if (error) {
      showToast(`Failed to update coupon: ${error.message}`, "error");
      return;
    }

    onCouponsChanged(
      coupons.map((c) =>
        c.id === coupon.id ? { ...c, is_active: nextState } : c
      )
    );
    showToast(
      nextState ? `${coupon.code} activated` : `${coupon.code} paused`,
      "info"
    );
  };

  const handleDelete = async (coupon: Coupon) => {
    if (!window.confirm(`Delete promo code "${coupon.code}" permanently?`)) {
      return;
    }
    setBusyId(coupon.id);
    const { error } = await supabase
      .from("coupons")
      .delete()
      .eq("id", coupon.id);
    setBusyId(null);

    if (error) {
      showToast(`Could not delete coupon: ${error.message}`, "error");
      return;
    }

    onCouponsChanged(coupons.filter((c) => c.id !== coupon.id));
    showToast(`Deleted ${coupon.code}`, "info");
  };

  return (
    <div className="space-y-6">
      {/* Create Coupon Form */}
      <form
        onSubmit={handleCreate}
        className="border border-gray-200 rounded-sm p-5 bg-white space-y-4"
      >
        <div className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-[#282C3F]">
          <Tag className="w-4 h-4 text-[#FF3F6C]" /> Create New Promo Code
        </div>

        {errorMsg && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs font-semibold rounded-xs">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-xs font-bold text-[#535766] mb-1">
              Code *
            </label>
            <input
              type="text"
              required
              value={code}
              onChange={(e) =>
                setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))
              }
              placeholder="DIWALI20"
              className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3 py-2 text-sm font-extrabold uppercase outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#535766] mb-1">
              Discount Type *
            </label>
            <select
              value={discountType}
              onChange={(e) =>
                setDiscountType(e.target.value as "percentage" | "flat")
              }
              className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3 py-2 text-sm bg-white outline-none"
            >
              <option value="percentage">Percentage (%)</option>
              <option value="flat">Flat Amount (₹)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#535766] mb-1">
              {discountType === "percentage"
                ? "Discount (%) *"
                : "Discount (₹) *"}
            </label>
            <input
              type="number"
              required
              min={1}
              max={discountType === "percentage" ? 90 : 50000}
              value={discountValue}
              onChange={(e) => setDiscountValue(e.target.value)}
              placeholder={discountType === "percentage" ? "15" : "250"}
              className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3 py-2 text-sm font-bold outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#535766] mb-1">
              Min Order (₹)
            </label>
            <input
              type="number"
              min={0}
              value={minOrderAmount}
              onChange={(e) => setMinOrderAmount(e.target.value)}
              placeholder="999"
              className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3 py-2 text-sm outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#535766] mb-1">
              Max Discount Cap (₹)
            </label>
            <input
              type="number"
              min={0}
              disabled={discountType === "flat"}
              value={discountType === "flat" ? discountValue : maxDiscount}
              onChange={(e) => setMaxDiscount(e.target.value)}
              placeholder="Optional"
              className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3 py-2 text-sm outline-none disabled:bg-gray-100"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={creating}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#FF3F6C] hover:bg-[#e6325d] text-white text-xs font-extrabold uppercase tracking-wider rounded-xs disabled:opacity-60 cursor-pointer"
        >
          {creating ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Plus className="w-4 h-4" />
          )}
          Create Coupon
        </button>
      </form>

      {/* Coupons Table */}
      <div className="overflow-x-auto border border-gray-200 rounded-sm bg-white">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="bg-[#FAFBFC] border-b border-gray-200 text-[11px] font-extrabold uppercase tracking-wider text-[#535766]">
              <th className="py-3.5 px-4">Promo Code</th>
              <th className="py-3.5 px-4">Offer</th>
              <th className="py-3.5 px-4">Min Order</th>
              <th className="py-3.5 px-4">Max Cap</th>
              <th className="py-3.5 px-4">Status</th>
              <th className="py-3.5 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {coupons.map((c) => (
              <tr key={c.id} className="hover:bg-gray-50/70">
                <td className="py-3.5 px-4 font-extrabold text-[#282C3F] tracking-wider">
                  {c.code}
                </td>
                <td className="py-3.5 px-4 text-xs font-bold text-[#FF3F6C]">
                  {c.discount_type === "percentage"
                    ? `${c.discount_value}% OFF`
                    : `Flat ${formatINR(c.discount_value)} OFF`}
                </td>
                <td className="py-3.5 px-4 text-xs text-[#535766]">
                  {formatINR(c.min_order_amount)}
                </td>
                <td className="py-3.5 px-4 text-xs text-[#535766]">
                  {c.max_discount ? formatINR(c.max_discount) : "No cap"}
                </td>
                <td className="py-3.5 px-4">
                  <span
                    className={`px-2.5 py-1 rounded-xs text-[11px] font-extrabold uppercase ${
                      c.is_active
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-gray-100 text-[#7E818C]"
                    }`}
                  >
                    {c.is_active ? "Active" : "Paused"}
                  </span>
                </td>
                <td className="py-3.5 px-4 text-right">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busyId === c.id}
                      onClick={() => handleToggleActive(c)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-gray-300 hover:border-[#282C3F] rounded-xs text-xs font-bold text-[#282C3F] cursor-pointer disabled:opacity-50"
                    >
                      <Power className="w-3.5 h-3.5" />
                      {c.is_active ? "Pause" : "Activate"}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === c.id}
                      onClick={() => handleDelete(c)}
                      aria-label="Delete coupon"
                      className="p-1.5 text-red-600 hover:bg-red-50 border border-gray-200 rounded-xs cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {coupons.length === 0 && (
              <tr>
                <td
                  colSpan={6}
                  className="py-10 text-center text-xs text-gray-500"
                >
                  No promo codes configured yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}