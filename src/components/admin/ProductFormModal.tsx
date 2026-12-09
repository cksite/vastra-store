"use client";

import React, { useState, useMemo } from "react";
import Image from "next/image";
import { X, Upload, Trash2, Plus, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Product, ProductCategory, ProductGender } from "@/types";
import { compressImageFile } from "@/lib/imageCompression";
import { useStore } from "@/context/StoreContext";

interface ProductFormModalProps {
  product: Product | null;
  onClose: () => void;
  onSaved: (saved: Product, isEdit: boolean) => void;
}

const CATEGORIES: ProductCategory[] = [
  "Men",
  "Women",
  "Kids",
  "Ethnic",
  "Footwear",
  "Accessories",
];
const GENDERS: ProductGender[] = ["Men", "Women", "Boys", "Girls", "Unisex"];
const SIZES = ["S", "M", "L", "XL", "XXL"] as const;

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export default function ProductFormModal({
  product,
  onClose,
  onSaved,
}: ProductFormModalProps) {
  const supabase = useMemo(() => createClient(), []);
  const { user, showToast } = useStore();
  const isEdit = Boolean(product);

  const [brand, setBrand] = useState(product?.brand || "");
  const [title, setTitle] = useState(product?.title || "");
  const [category, setCategory] = useState<ProductCategory>(
    product?.category || "Men"
  );
  const [subCategory, setSubCategory] = useState(product?.sub_category || "");
  const [gender, setGender] = useState<ProductGender>(product?.gender || "Men");
  const [mrp, setMrp] = useState<string>(product ? String(product.mrp) : "");
  const [price, setPrice] = useState<string>(
    product ? String(product.price) : ""
  );
  const [color, setColor] = useState(product?.color || "Black");
  const [colorHex, setColorHex] = useState(product?.color_hex || "#282C3F");
  const [description, setDescription] = useState(product?.description || "");
  const [materialCare, setMaterialCare] = useState(
    product?.material_care || "100% Cotton. Machine wash cold."
  );
  const [sizes, setSizes] = useState<Record<string, number>>(
    product?.sizes || { S: 10, M: 15, L: 15, XL: 10, XXL: 5 }
  );
  const [images, setImages] = useState<string[]>(product?.images || []);
  const [manualImageUrl, setManualImageUrl] = useState("");
  const [isTrending, setIsTrending] = useState(product?.is_trending || false);
  const [isDealOfDay, setIsDealOfDay] = useState(
    product?.is_deal_of_day || false
  );

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const numericMrp = Number(mrp) || 0;
  const numericPrice = Number(price) || 0;
  const liveDiscount =
    numericMrp > 0 && numericPrice > 0 && numericPrice <= numericMrp
      ? Math.round(((numericMrp - numericPrice) / numericMrp) * 100)
      : 0;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);
    setErrorMsg("");
    const uploadedUrls: string[] = [];
    let totalSavedKB = 0;

    for (const rawFile of Array.from(files)) {
      if (!rawFile.type.startsWith("image/")) {
        setErrorMsg("Only image files (JPG, PNG, WebP) are allowed.");
        continue;
      }
      if (rawFile.size > 12 * 1024 * 1024) {
        setErrorMsg("Original image must be smaller than 12 MB.");
        continue;
      }

      const file = await compressImageFile(rawFile, {
        maxWidth: 1200,
        maxHeight: 1600,
        quality: 0.82,
      });
      totalSavedKB += Math.max(0, Math.round((rawFile.size - file.size) / 1024));

      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const filePath = `products/${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("product-images")
        .upload(filePath, file, {
          cacheControl: "3600",
          upsert: false,
        });

      if (uploadError) {
        setErrorMsg(`Upload failed: ${uploadError.message}`);
        continue;
      }

      const { data: publicUrlData } = supabase.storage
        .from("product-images")
        .getPublicUrl(filePath);

      if (publicUrlData?.publicUrl) {
        uploadedUrls.push(publicUrlData.publicUrl);
      }
    }

    if (uploadedUrls.length > 0) {
      setImages((prev) => [...prev, ...uploadedUrls]);
      showToast(
        totalSavedKB > 20
          ? `Uploaded ${uploadedUrls.length} image(s) — auto-compressed & saved ${totalSavedKB} KB!`
          : `Uploaded ${uploadedUrls.length} image(s) to Supabase Storage`
      );
    }

    setUploading(false);
    e.target.value = "";
  };

  const handleAddManualUrl = () => {
    const trimmed = manualImageUrl.trim();
    if (!trimmed.startsWith("https://")) {
      setErrorMsg("Image URL must start with https://");
      return;
    }
    setImages((prev) => [...prev, trimmed]);
    setManualImageUrl("");
    setErrorMsg("");
  };

  const handleRemoveImage = (index: number) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSizeStockChange = (sz: string, val: string) => {
    const parsed = Math.max(0, parseInt(val || "0", 10) || 0);
    setSizes((prev) => ({ ...prev, [sz]: parsed }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (!user) {
      setErrorMsg("You must be signed in.");
      return;
    }
    if (numericMrp <= 0 || numericPrice <= 0) {
      setErrorMsg("MRP and Selling Price must be greater than ₹0.");
      return;
    }
    if (numericPrice > numericMrp) {
      setErrorMsg("Selling Price cannot be higher than MRP.");
      return;
    }
    if (images.length === 0) {
      setErrorMsg(
        "Please upload at least 1 product image (2 recommended for hover swap)."
      );
      return;
    }

    setSaving(true);

    const payload = {
      title: title.trim(),
      brand: brand.trim(),
      description: description.trim(),
      material_care: materialCare.trim() || "100% Cotton. Machine wash cold.",
      category,
      sub_category: subCategory.trim() || "Apparel",
      gender,
      mrp: Math.round(numericMrp),
      price: Math.round(numericPrice),
      sizes,
      color: color.trim(),
      color_hex: colorHex,
      images,
      is_trending: isTrending,
      is_deal_of_day: isDealOfDay,
      updated_at: new Date().toISOString(),
    };

    if (isEdit && product) {
      const { data, error } = await supabase
        .from("products")
        .update(payload)
        .eq("id", product.id)
        .select("*")
        .single();

      setSaving(false);

      if (error || !data) {
        setErrorMsg(error?.message || "Failed to update product.");
        return;
      }

      showToast("Product updated successfully!");
      onSaved(data as Product, true);
    } else {
      const uniqueSlug = `${slugify(`${brand}-${title}`)}-${Math.random()
        .toString(36)
        .slice(2, 6)}`;

      const { data, error } = await supabase
        .from("products")
        .insert({
          ...payload,
          seller_id: user.id,
          slug: uniqueSlug,
        })
        .select("*")
        .single();

      setSaving(false);

      if (error || !data) {
        setErrorMsg(error?.message || "Failed to add product.");
        return;
      }

      showToast("New product published to storefront!");
      onSaved(data as Product, false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-sm shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between bg-[#FAFBFC]">
          <div>
            <h2 className="text-lg font-extrabold text-[#282C3F]">
              {isEdit ? "Edit Product" : "Add New Clothing Product"}
            </h2>
            <p className="text-xs text-[#535766]">
              Photos are auto-compressed for fast loading &amp; WhatsApp
              previews
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-gray-500 hover:text-[#282C3F] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-6 space-y-6"
        >
          {errorMsg && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs font-semibold rounded-xs">
              {errorMsg}
            </div>
          )}

          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wider text-[#282C3F] mb-2">
              Product Images * (Upload 2+ for Hover Swap)
            </label>

            <div className="grid grid-cols-3 sm:grid-cols-5 gap-3 mb-3">
              {images.map((url, idx) => (
                <div
                  key={`${url}-${idx}`}
                  className="relative aspect-[3/4] rounded-xs overflow-hidden border border-gray-200 bg-gray-50 group"
                >
                  <Image
                    src={url}
                    alt={`Product ${idx + 1}`}
                    fill
                    sizes="120px"
                    className="object-cover"
                  />
                  {idx === 0 && (
                    <span className="absolute bottom-1 left-1 bg-[#282C3F]/85 text-white text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-xs">
                      Cover
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => handleRemoveImage(idx)}
                    aria-label="Remove image"
                    className="absolute top-1 right-1 w-6 h-6 rounded-full bg-red-600 text-white flex items-center justify-center opacity-90 hover:opacity-100 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}

              <label className="aspect-[3/4] rounded-xs border-2 border-dashed border-gray-300 hover:border-[#FF3F6C] bg-[#FAFBFC] flex flex-col items-center justify-center text-center p-2 cursor-pointer transition-colors">
                {uploading ? (
                  <Loader2 className="w-6 h-6 text-[#FF3F6C] animate-spin" />
                ) : (
                  <>
                    <Upload className="w-5 h-5 text-[#FF3F6C] mb-1" />
                    <span className="text-[11px] font-bold text-[#282C3F]">
                      Upload Photo
                    </span>
                    <span className="text-[10px] text-[#7E818C]">
                      Auto-Optimized
                    </span>
                  </>
                )}
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={uploading}
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            <div className="flex gap-2">
              <input
                type="url"
                value={manualImageUrl}
                onChange={(e) => setManualImageUrl(e.target.value)}
                placeholder="Or paste an Unsplash / HTTPS image URL..."
                className="flex-1 border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3 py-2 text-xs outline-none"
              />
              <button
                type="button"
                onClick={handleAddManualUrl}
                className="px-3.5 py-2 border border-gray-300 hover:border-[#282C3F] text-xs font-bold text-[#282C3F] rounded-xs inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add URL
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#535766] mb-1">
                Brand Name *
              </label>
              <input
                type="text"
                required
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="e.g., Roadster, Biba, Zara"
                className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3 py-2 text-sm outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#535766] mb-1">
                Product Title *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Slim Fit Pure Cotton Oxford Shirt"
                className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3 py-2 text-sm outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#535766] mb-1">
                Category *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ProductCategory)}
                className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3 py-2 text-sm bg-white outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#535766] mb-1">
                Sub-Category *
              </label>
              <input
                type="text"
                required
                value={subCategory}
                onChange={(e) => setSubCategory(e.target.value)}
                placeholder="e.g., T-Shirts, Kurtas, Dresses, Sneakers"
                className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3 py-2 text-sm outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#535766] mb-1">
                Gender *
              </label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as ProductGender)}
                className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3 py-2 text-sm bg-white outline-none"
              >
                {GENDERS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#535766] mb-1">
                Colour &amp; Swatch *
              </label>
              <div className="flex gap-2">
                <input
                  type="color"
                  value={colorHex}
                  onChange={(e) => setColorHex(e.target.value)}
                  className="w-11 h-9.5 border border-gray-300 rounded-xs p-0.5 cursor-pointer bg-white"
                />
                <input
                  type="text"
                  required
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  placeholder="e.g., Navy Blue"
                  className="flex-1 border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3 py-2 text-sm outline-none"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 bg-[#FAFBFC] border border-gray-200 rounded-xs">
            <div>
              <label className="block text-xs font-bold text-[#535766] mb-1">
                MRP (₹) *
              </label>
              <input
                type="number"
                required
                min={1}
                value={mrp}
                onChange={(e) => setMrp(e.target.value)}
                placeholder="1999"
                className="w-full border border-gray-300 bg-white focus:border-[#FF3F6C] rounded-xs px-3 py-2 text-sm font-bold outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#535766] mb-1">
                Selling Price (₹) *
              </label>
              <input
                type="number"
                required
                min={1}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="999"
                className="w-full border border-gray-300 bg-white focus:border-[#FF3F6C] rounded-xs px-3 py-2 text-sm font-bold outline-none"
              />
            </div>

            <div className="flex flex-col justify-center">
              <span className="text-xs font-bold text-[#535766]">
                Auto Discount
              </span>
              <span className="text-xl font-extrabold text-[#FF905A] mt-0.5">
                {liveDiscount}% OFF
              </span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wider text-[#282C3F] mb-2">
              Inventory Stock by Size (Set 0 for Out of Stock)
            </label>
            <div className="grid grid-cols-5 gap-3">
              {SIZES.map((sz) => (
                <div key={sz}>
                  <label className="block text-center text-xs font-bold text-[#535766] mb-1">
                    {sz}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={sizes[sz] ?? 0}
                    onChange={(e) => handleSizeStockChange(sz, e.target.value)}
                    className="w-full text-center border border-gray-300 focus:border-[#FF3F6C] rounded-xs py-2 text-sm font-bold outline-none"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-[#535766] mb-1">
                Product Description *
              </label>
              <textarea
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe fabric, fit, styling, and key features..."
                className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs p-3 text-sm outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#535766] mb-1">
                Material &amp; Care Instructions
              </label>
              <input
                type="text"
                value={materialCare}
                onChange={(e) => setMaterialCare(e.target.value)}
                className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3 py-2 text-sm outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-6 pt-1">
            <label className="flex items-center gap-2 text-sm font-semibold text-[#282C3F] cursor-pointer">
              <input
                type="checkbox"
                checked={isTrending}
                onChange={(e) => setIsTrending(e.target.checked)}
                className="w-4 h-4 accent-[#FF3F6C]"
              />
              Feature in &ldquo;Trending Now&rdquo;
            </label>

            <label className="flex items-center gap-2 text-sm font-semibold text-[#282C3F] cursor-pointer">
              <input
                type="checkbox"
                checked={isDealOfDay}
                onChange={(e) => setIsDealOfDay(e.target.checked)}
                className="w-4 h-4 accent-[#FF3F6C]"
              />
              Include in &ldquo;Deals of the Day&rdquo;
            </label>
          </div>

          <div className="pt-4 border-t border-gray-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 border border-gray-300 text-xs font-extrabold uppercase tracking-wider text-[#535766] hover:text-[#282C3F] rounded-xs cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="px-7 py-2.5 bg-[#FF3F6C] hover:bg-[#e6325d] text-white text-xs font-extrabold uppercase tracking-wider rounded-xs flex items-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {isEdit ? "Save Changes" : "Publish Product"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}