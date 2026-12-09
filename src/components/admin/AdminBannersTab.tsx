"use client";

import React, { useState, useMemo } from "react";
import Image from "next/image";
import {
  Image as ImageIcon,
  Plus,
  Trash2,
  Power,
  Upload,
  Loader2,
  Pencil,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Banner } from "@/types";
import { compressImageFile } from "@/lib/imageCompression";
import { useStore } from "@/context/StoreContext";

interface AdminBannersTabProps {
  banners: Banner[];
  onBannersChanged: (next: Banner[]) => void;
}

const EMPTY_FORM = {
  badge: "SEASONAL SALE • LIVE NOW",
  headline: "",
  subheadline: "",
  cta_label: "Shop Now",
  cta_href: "/products",
  coupon_hint: "",
  image_url: "",
  sort_order: 1,
};

export default function AdminBannersTab({
  banners,
  onBannersChanged,
}: AdminBannersTabProps) {
  const supabase = useMemo(() => createClient(), []);
  const { showToast } = useStore();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState("");

  const startEdit = (b: Banner) => {
    setEditingId(b.id);
    setForm({
      badge: b.badge,
      headline: b.headline,
      subheadline: b.subheadline,
      cta_label: b.cta_label,
      cta_href: b.cta_href,
      coupon_hint: b.coupon_hint,
      image_url: b.image_url,
      sort_order: b.sort_order,
    });
    setErrorMsg("");
  };

  const resetForm = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, sort_order: banners.length + 1 });
    setErrorMsg("");
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;

    setUploading(true);
    setErrorMsg("");

    try {
      const compressed = await compressImageFile(rawFile, {
        maxWidth: 1600,
        maxHeight: 900,
        quality: 0.82,
      });

      const filePath = `banners/${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 7)}.jpg`;

      const { error } = await supabase.storage
        .from("product-images")
        .upload(filePath, compressed, { cacheControl: "3600", upsert: false });

      if (error) {
        setErrorMsg(`Banner upload failed: ${error.message}`);
      } else {
        const { data } = supabase.storage
          .from("product-images")
          .getPublicUrl(filePath);
        if (data?.publicUrl) {
          setForm((prev) => ({ ...prev, image_url: data.publicUrl }));
          showToast(
            `Banner uploaded (${Math.round(compressed.size / 1024)} KB)`
          );
        }
      }
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (!form.headline.trim() || !form.image_url.trim()) {
      setErrorMsg("Headline and a Banner Image are required.");
      return;
    }

    setSaving(true);
    const payload = {
      badge: form.badge.trim() || "FEATURED",
      headline: form.headline.trim(),
      subheadline: form.subheadline.trim(),
      cta_label: form.cta_label.trim() || "Shop Now",
      cta_href: form.cta_href.trim() || "/products",
      coupon_hint: form.coupon_hint.trim(),
      image_url: form.image_url.trim(),
      sort_order: Number(form.sort_order) || 1,
    };

    if (editingId) {
      const { data, error } = await supabase
        .from("banners")
        .update(payload)
        .eq("id", editingId)
        .select("*")
        .single();
      setSaving(false);

      if (error || !data) {
        setErrorMsg(error?.message || "Failed to update banner.");
        return;
      }

      onBannersChanged(
        banners
          .map((b) => (b.id === editingId ? (data as Banner) : b))
          .sort((a, b) => a.sort_order - b.sort_order)
      );
      showToast("Homepage banner updated!");
      resetForm();
    } else {
      const { data, error } = await supabase
        .from("banners")
        .insert({ ...payload, is_active: true })
        .select("*")
        .single();
      setSaving(false);

      if (error || !data) {
        setErrorMsg(error?.message || "Failed to create banner.");
        return;
      }

      onBannersChanged(
        [...banners, data as Banner].sort((a, b) => a.sort_order - b.sort_order)
      );
      showToast("New homepage banner published!");
      resetForm();
    }
  };

  const handleToggle = async (b: Banner) => {
    setBusyId(b.id);
    const next = !b.is_active;
    const { error } = await supabase
      .from("banners")
      .update({ is_active: next })
      .eq("id", b.id);
    setBusyId(null);

    if (error) {
      showToast(`Error: ${error.message}`, "error");
      return;
    }

    onBannersChanged(
      banners.map((item) =>
        item.id === b.id ? { ...item, is_active: next } : item
      )
    );
    showToast(next ? "Banner activated" : "Banner hidden", "info");
  };

  const handleDelete = async (b: Banner) => {
    if (!window.confirm(`Delete banner "${b.headline}"?`)) return;
    setBusyId(b.id);
    const { error } = await supabase.from("banners").delete().eq("id", b.id);
    setBusyId(null);

    if (error) {
      showToast(`Error: ${error.message}`, "error");
      return;
    }

    onBannersChanged(banners.filter((item) => item.id !== b.id));
    if (editingId === b.id) resetForm();
    showToast("Banner deleted", "info");
  };

  return (
    <div className="space-y-6">
      {/* Banner Editor Form */}
      <form
        onSubmit={handleSubmit}
        className="border border-gray-200 rounded-sm p-5 bg-white space-y-4"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-[#282C3F]">
            <ImageIcon className="w-4 h-4 text-[#FF3F6C]" />
            {editingId ? "Edit Homepage Banner" : "Add Homepage Hero Banner"}
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#535766] hover:text-[#282C3F] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" /> Cancel Edit
            </button>
          )}
        </div>

        {errorMsg && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs font-semibold rounded-xs">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-bold text-[#535766] mb-1">
              Top Badge
            </label>
            <input
              type="text"
              value={form.badge}
              onChange={(e) => setForm({ ...form, badge: e.target.value })}
              placeholder="DIWALI MEGA SALE • LIVE"
              className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3 py-2 text-sm outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#535766] mb-1">
              Headline *
            </label>
            <input
              type="text"
              required
              value={form.headline}
              onChange={(e) => setForm({ ...form, headline: e.target.value })}
              placeholder="UP TO 60% OFF ETHNIC"
              className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3 py-2 text-sm font-bold outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#535766] mb-1">
              Slide Order (1 = First)
            </label>
            <input
              type="number"
              min={1}
              value={form.sort_order}
              onChange={(e) =>
                setForm({ ...form, sort_order: Number(e.target.value) || 1 })
              }
              className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3 py-2 text-sm outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-[#535766] mb-1">
              Subheadline
            </label>
            <input
              type="text"
              value={form.subheadline}
              onChange={(e) =>
                setForm({ ...form, subheadline: e.target.value })
              }
              placeholder="Fresh festive arrivals from Biba, Anouk & top local boutiques"
              className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3 py-2 text-sm outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#535766] mb-1">
              Coupon Hint Pill
            </label>
            <input
              type="text"
              value={form.coupon_hint}
              onChange={(e) =>
                setForm({ ...form, coupon_hint: e.target.value })
              }
              placeholder="Use code FESTIVE15 for 15% OFF"
              className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3 py-2 text-sm outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#535766] mb-1">
              Button Text
            </label>
            <input
              type="text"
              value={form.cta_label}
              onChange={(e) => setForm({ ...form, cta_label: e.target.value })}
              placeholder="Shop Now"
              className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3 py-2 text-sm outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#535766] mb-1">
              Button Destination Link
            </label>
            <input
              type="text"
              value={form.cta_href}
              onChange={(e) => setForm({ ...form, cta_href: e.target.value })}
              placeholder="/products?category=Ethnic"
              className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3 py-2 text-sm outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#535766] mb-1">
              Banner Image (16:6 Landscape) *
            </label>
            <div className="flex gap-2">
              <input
                type="url"
                required
                value={form.image_url}
                onChange={(e) =>
                  setForm({ ...form, image_url: e.target.value })
                }
                placeholder="https://... or upload ->"
                className="flex-1 min-w-0 border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3 py-2 text-xs outline-none"
              />
              <label className="px-3 py-2 border border-gray-300 hover:border-[#FF3F6C] rounded-xs text-xs font-bold text-[#282C3F] inline-flex items-center gap-1 cursor-pointer shrink-0">
                {uploading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Upload className="w-3.5 h-3.5 text-[#FF3F6C]" />
                )}
                Upload
                <input
                  type="file"
                  accept="image/*"
                  disabled={uploading}
                  onChange={handleImageUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving || uploading}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#FF3F6C] hover:bg-[#e6325d] text-white text-xs font-extrabold uppercase tracking-wider rounded-xs disabled:opacity-60 cursor-pointer"
        >
          {saving ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Plus className="w-4 h-4" />
          )}
          {editingId ? "Save Banner Changes" : "Publish Banner"}
        </button>
      </form>

      {/* Banner Preview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {banners.map((b) => (
          <div
            key={b.id}
            className="border border-gray-200 rounded-sm overflow-hidden bg-white flex flex-col"
          >
            <div className="relative h-40 w-full bg-[#282C3F]">
              <Image
                src={b.image_url}
                alt={b.headline}
                fill
                sizes="(max-width: 768px) 100vw, 50vw"
                className={`object-cover ${!b.is_active ? "opacity-40 grayscale" : ""}`}
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#282C3F]/85 via-[#282C3F]/45 to-transparent p-4 flex flex-col justify-center text-white">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#FFD1DC]">
                  Slide #{b.sort_order} • {b.badge}
                </span>
                <p className="text-lg font-extrabold leading-tight mt-0.5">
                  {b.headline}
                </p>
                <p className="text-xs text-gray-200 line-clamp-1 mt-0.5">
                  {b.subheadline}
                </p>
              </div>
              <span
                className={`absolute top-2.5 right-2.5 px-2 py-0.5 rounded-xs text-[10px] font-extrabold uppercase ${
                  b.is_active
                    ? "bg-emerald-600 text-white"
                    : "bg-gray-700 text-gray-200"
                }`}
              >
                {b.is_active ? "Live" : "Hidden"}
              </span>
            </div>

            <div className="px-4 py-3 flex items-center justify-between gap-2 text-xs bg-[#FAFBFC]">
              <span className="text-[#535766] truncate">
                CTA: <strong>{b.cta_label}</strong> → {b.cta_href}
              </span>
              <div className="inline-flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => startEdit(b)}
                  aria-label="Edit banner"
                  className="p-1.5 text-blue-600 hover:bg-blue-50 border border-gray-200 rounded-xs cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={busyId === b.id}
                  onClick={() => handleToggle(b)}
                  aria-label="Toggle banner visibility"
                  className="p-1.5 text-[#282C3F] hover:bg-gray-100 border border-gray-200 rounded-xs cursor-pointer"
                >
                  <Power className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={busyId === b.id}
                  onClick={() => handleDelete(b)}
                  aria-label="Delete banner"
                  className="p-1.5 text-red-600 hover:bg-red-50 border border-gray-200 rounded-xs cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}