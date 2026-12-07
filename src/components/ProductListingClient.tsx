"use client";

import React, { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import {
  SlidersHorizontal,
  X,
  ChevronDown,
  RotateCcw,
  Search,
} from "lucide-react";
import { Product } from "@/types";
import ProductCard from "@/components/ProductCard";
import { formatINR } from "@/lib/utils";

interface InitialParams {
  category: string;
  sub: string;
  gender: string;
  brand: string;
  q: string;
  sort: string;
}

interface ProductListingClientProps {
  initialProducts: Product[];
  initialParams: InitialParams;
}

const ALL_CATEGORIES = [
  "Men",
  "Women",
  "Kids",
  "Ethnic",
  "Footwear",
  "Accessories",
];
const ALL_GENDERS = ["Men", "Women", "Boys", "Girls", "Unisex"];
const ALL_SIZES = ["S", "M", "L", "XL", "XXL"];
const DISCOUNT_OPTIONS = [
  { label: "10% and above", value: 10 },
  { label: "30% and above", value: 30 },
  { label: "40% and above", value: 40 },
  { label: "50% and above", value: 50 },
];

type SortOption =
  | "recommended"
  | "price_asc"
  | "price_desc"
  | "discount"
  | "newest";

export default function ProductListingClient({
  initialProducts,
  initialParams,
}: ProductListingClientProps) {
  const maxCatalogPrice = useMemo(() => {
    if (initialProducts.length === 0) return 10000;
    const highest = Math.max(...initialProducts.map((p) => p.price));
    return Math.ceil(highest / 500) * 500;
  }, [initialProducts]);

  // Filter states
  const [selectedCategories, setSelectedCategories] = useState<string[]>(
    initialParams.category ? [initialParams.category] : []
  );
  const [selectedSubCategory, setSelectedSubCategory] = useState<string>(
    initialParams.sub || ""
  );
  const [selectedGenders, setSelectedGenders] = useState<string[]>(
    initialParams.gender ? [initialParams.gender] : []
  );
  const [selectedBrands, setSelectedBrands] = useState<string[]>(
    initialParams.brand ? [initialParams.brand] : []
  );
  const [selectedSizes, setSelectedSizes] = useState<string[]>([]);
  const [selectedColors, setSelectedColors] = useState<string[]>([]);
  const [minDiscount, setMinDiscount] = useState<number>(0);
  const [maxPrice, setMaxPrice] = useState<number>(maxCatalogPrice);
  const [searchQuery, setSearchQuery] = useState<string>(initialParams.q || "");
  const [sortBy, setSortBy] = useState<SortOption>(
    (initialParams.sort as SortOption) || "recommended"
  );
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // Sync filters when user clicks another Navbar Mega-Menu or search link
  useEffect(() => {
    setSelectedCategories(
      initialParams.category ? [initialParams.category] : []
    );
    setSelectedSubCategory(initialParams.sub || "");
    setSelectedGenders(initialParams.gender ? [initialParams.gender] : []);
    setSelectedBrands(initialParams.brand ? [initialParams.brand] : []);
    setSearchQuery(initialParams.q || "");
    setSortBy((initialParams.sort as SortOption) || "recommended");
  }, [initialParams]);

  // Dynamic Brand & Colour lists from Supabase catalog
  const availableBrands = useMemo(() => {
    return Array.from(new Set(initialProducts.map((p) => p.brand))).sort();
  }, [initialProducts]);

  const availableColors = useMemo(() => {
    const colorMap = new Map<string, string>();
    initialProducts.forEach((p) => {
      if (!colorMap.has(p.color)) {
        colorMap.set(p.color, p.color_hex);
      }
    });
    return Array.from(colorMap.entries()).map(([name, hex]) => ({ name, hex }));
  }, [initialProducts]);

  const toggleSelection = (
    value: string,
    list: string[],
    setter: React.Dispatch<React.SetStateAction<string[]>>
  ) => {
    if (list.includes(value)) {
      setter(list.filter((item) => item !== value));
    } else {
      setter([...list, value]);
    }
  };

  const clearAllFilters = () => {
    setSelectedCategories([]);
    setSelectedSubCategory("");
    setSelectedGenders([]);
    setSelectedBrands([]);
    setSelectedSizes([]);
    setSelectedColors([]);
    setMinDiscount(0);
    setMaxPrice(maxCatalogPrice);
    setSearchQuery("");
  };

  const activeFilterCount =
    selectedCategories.length +
    (selectedSubCategory ? 1 : 0) +
    selectedGenders.length +
    selectedBrands.length +
    selectedSizes.length +
    selectedColors.length +
    (minDiscount > 0 ? 1 : 0) +
    (maxPrice < maxCatalogPrice ? 1 : 0) +
    (searchQuery.trim() ? 1 : 0);

  // Live Filtering + Sorting
  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = initialProducts.filter((p) => {
      if (q) {
        const haystack =
          `${p.title} ${p.brand} ${p.category} ${p.sub_category} ${p.color} ${p.gender}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      if (
        selectedCategories.length > 0 &&
        !selectedCategories.includes(p.category)
      ) {
        return false;
      }

      if (
        selectedSubCategory &&
        p.sub_category.toLowerCase() !== selectedSubCategory.toLowerCase()
      ) {
        return false;
      }

      if (selectedGenders.length > 0 && !selectedGenders.includes(p.gender)) {
        return false;
      }

      if (selectedBrands.length > 0 && !selectedBrands.includes(p.brand)) {
        return false;
      }

      if (selectedSizes.length > 0) {
        const hasAvailableSize = selectedSizes.some(
          (sz) => (p.sizes?.[sz] ?? 0) > 0
        );
        if (!hasAvailableSize) return false;
      }

      if (selectedColors.length > 0 && !selectedColors.includes(p.color)) {
        return false;
      }

      if (p.price > maxPrice) return false;

      if (p.discount_percent < minDiscount) return false;

      return true;
    });

    const sorted = [...filtered];
    switch (sortBy) {
      case "price_asc":
        sorted.sort((a, b) => a.price - b.price);
        break;
      case "price_desc":
        sorted.sort((a, b) => b.price - a.price);
        break;
      case "discount":
        sorted.sort((a, b) => b.discount_percent - a.discount_percent);
        break;
      case "newest":
        sorted.sort(
          (a, b) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
        break;
      case "recommended":
      default:
        sorted.sort(
          (a, b) =>
            Number(b.is_trending) - Number(a.is_trending) ||
            b.rating * b.rating_count - a.rating * a.rating_count
        );
        break;
    }

    return sorted;
  }, [
    initialProducts,
    searchQuery,
    selectedCategories,
    selectedSubCategory,
    selectedGenders,
    selectedBrands,
    selectedSizes,
    selectedColors,
    maxPrice,
    minDiscount,
    sortBy,
  ]);

  // Reusable Filter Panel (used in both Desktop Sidebar & Mobile Drawer)
  const renderFilterSections = () => (
    <div className="divide-y divide-gray-200 text-sm">
      {/* Category */}
      <div className="py-4">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#282C3F] mb-3">
          Categories
        </h3>
        <div className="space-y-2">
          {ALL_CATEGORIES.map((cat) => (
            <label
              key={cat}
              className="flex items-center gap-2.5 cursor-pointer text-[#535766] hover:text-[#282C3F]"
            >
              <input
                type="checkbox"
                checked={selectedCategories.includes(cat)}
                onChange={() =>
                  toggleSelection(cat, selectedCategories, setSelectedCategories)
                }
                className="w-4 h-4 accent-[#FF3F6C] rounded-xs cursor-pointer"
              />
              <span>{cat}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Gender */}
      <div className="py-4">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#282C3F] mb-3">
          Gender
        </h3>
        <div className="space-y-2">
          {ALL_GENDERS.map((g) => (
            <label
              key={g}
              className="flex items-center gap-2.5 cursor-pointer text-[#535766] hover:text-[#282C3F]"
            >
              <input
                type="checkbox"
                checked={selectedGenders.includes(g)}
                onChange={() =>
                  toggleSelection(g, selectedGenders, setSelectedGenders)
                }
                className="w-4 h-4 accent-[#FF3F6C] rounded-xs cursor-pointer"
              />
              <span>{g}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Price Range Slider */}
      <div className="py-4">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#282C3F]">
            Price Range
          </h3>
          <span className="text-xs font-bold text-[#FF3F6C]">
            Up to {formatINR(maxPrice)}
          </span>
        </div>
        <input
          type="range"
          min={400}
          max={maxCatalogPrice}
          step={100}
          value={maxPrice}
          onChange={(e) => setMaxPrice(Number(e.target.value))}
          className="w-full accent-[#FF3F6C] cursor-pointer"
        />
        <div className="flex justify-between text-[11px] text-[#7E818C] mt-1">
          <span>₹400</span>
          <span>{formatINR(maxCatalogPrice)}</span>
        </div>
      </div>

      {/* Brand */}
      <div className="py-4">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#282C3F] mb-3">
          Brand
        </h3>
        <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
          {availableBrands.map((brand) => (
            <label
              key={brand}
              className="flex items-center gap-2.5 cursor-pointer text-[#535766] hover:text-[#282C3F]"
            >
              <input
                type="checkbox"
                checked={selectedBrands.includes(brand)}
                onChange={() =>
                  toggleSelection(brand, selectedBrands, setSelectedBrands)
                }
                className="w-4 h-4 accent-[#FF3F6C] rounded-xs cursor-pointer"
              />
              <span className="truncate">{brand}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Size Pills */}
      <div className="py-4">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#282C3F] mb-3">
          Size
        </h3>
        <div className="flex flex-wrap gap-2">
          {ALL_SIZES.map((sz) => {
            const active = selectedSizes.includes(sz);
            return (
              <button
                key={sz}
                type="button"
                onClick={() =>
                  toggleSelection(sz, selectedSizes, setSelectedSizes)
                }
                className={`px-3 py-1.5 text-xs font-bold border rounded-xs transition-colors ${
                  active
                    ? "border-[#FF3F6C] bg-[#FFF0F4] text-[#FF3F6C]"
                    : "border-gray-300 text-[#282C3F] hover:border-[#282C3F]"
                }`}
              >
                {sz}
              </button>
            );
          })}
        </div>
      </div>

      {/* Colour Swatches */}
      <div className="py-4">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#282C3F] mb-3">
          Colour
        </h3>
        <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
          {availableColors.map((c) => (
            <label
              key={c.name}
              className="flex items-center gap-2.5 cursor-pointer text-[#535766] hover:text-[#282C3F]"
            >
              <input
                type="checkbox"
                checked={selectedColors.includes(c.name)}
                onChange={() =>
                  toggleSelection(c.name, selectedColors, setSelectedColors)
                }
                className="w-4 h-4 accent-[#FF3F6C] rounded-xs cursor-pointer"
              />
              <span
                className="w-4 h-4 rounded-full border border-gray-300 shrink-0"
                style={{ backgroundColor: c.hex }}
              />
              <span>{c.name}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Discount Range */}
      <div className="py-4">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#282C3F] mb-3">
          Discount Range
        </h3>
        <div className="space-y-2">
          {DISCOUNT_OPTIONS.map((opt) => (
            <label
              key={opt.value}
              className="flex items-center gap-2.5 cursor-pointer text-[#535766] hover:text-[#282C3F]"
            >
              <input
                type="radio"
                name="discount_filter"
                checked={minDiscount === opt.value}
                onChange={() => setMinDiscount(opt.value)}
                className="w-4 h-4 accent-[#FF3F6C] cursor-pointer"
              />
              <span>{opt.label}</span>
            </label>
          ))}
          {minDiscount > 0 && (
            <button
              type="button"
              onClick={() => setMinDiscount(0)}
              className="text-xs font-bold text-[#FF3F6C] hover:underline mt-1"
            >
              Reset discount filter
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-6">
      {/* Breadcrumb & Heading */}
      <div className="mb-5">
        <nav className="text-xs text-[#7E818C] flex items-center gap-1.5 mb-2">
          <Link href="/" className="hover:text-[#282C3F]">
            Home
          </Link>
          <span>/</span>
          <span className="font-bold text-[#282C3F]">
            {selectedCategories.length === 1
              ? selectedCategories[0]
              : searchQuery
              ? `Search: "${searchQuery}"`
              : "All Fashion"}
          </span>
          {selectedSubCategory && (
            <>
              <span>/</span>
              <span className="font-bold text-[#282C3F]">
                {selectedSubCategory}
              </span>
            </>
          )}
        </nav>

        <div className="flex flex-wrap items-baseline gap-2">
          <h1 className="text-lg sm:text-xl font-extrabold text-[#282C3F]">
            {selectedCategories.length === 1
              ? `${selectedCategories[0]} Collection`
              : searchQuery
              ? `Results for "${searchQuery}"`
              : "All Products"}
          </h1>
          <span className="text-sm text-[#7E818C]">
            — {filteredProducts.length}{" "}
            {filteredProducts.length === 1 ? "item" : "items"}
          </span>
        </div>
      </div>

      {/* Top Bar: Mobile Filter Button + Active Chips + Sort Dropdown */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-gray-200">
        <div className="flex items-center gap-3">
          {/* Mobile Filter Trigger */}
          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="lg:hidden inline-flex items-center gap-2 px-3.5 py-2 border border-gray-300 rounded-xs text-xs font-extrabold uppercase tracking-wide text-[#282C3F] hover:border-[#FF3F6C]"
          >
            <SlidersHorizontal className="w-4 h-4" />
            Filters {activeFilterCount > 0 ? `(${activeFilterCount})` : ""}
          </button>

          {/* Desktop Filters Header */}
          <div className="hidden lg:flex items-center justify-between w-60 pr-4">
            <span className="text-sm font-extrabold uppercase tracking-wider text-[#282C3F]">
              Filters
            </span>
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="text-xs font-extrabold uppercase text-[#FF3F6C] hover:underline"
              >
                Clear All
              </button>
            )}
          </div>
        </div>

        {/* Sort Dropdown */}
        <div className="relative flex items-center gap-2 border border-gray-300 rounded-xs px-3 py-2 bg-white text-xs sm:text-sm">
          <span className="text-[#535766]">Sort by:</span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            aria-label="Sort products"
            className="font-bold text-[#282C3F] bg-transparent outline-none cursor-pointer pr-5 appearance-none"
          >
            <option value="recommended">Recommended</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="discount">Better Discount</option>
            <option value="newest">What&apos;s New</option>
          </select>
          <ChevronDown className="w-4 h-4 text-[#535766] pointer-events-none absolute right-2.5" />
        </div>
      </div>

      {/* Main Split Layout: Sidebar + Product Grid */}
      <div className="flex gap-8">
        {/* Desktop Left Sidebar */}
        <aside className="hidden lg:block w-60 shrink-0 border-r border-gray-200 pr-5">
          {renderFilterSections()}
        </aside>

        {/* Right Content Area */}
        <div className="flex-1 pt-5">
          {/* Active Filter Pills */}
          {activeFilterCount > 0 && (
            <div className="flex flex-wrap items-center gap-2 mb-5">
              {searchQuery.trim() && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold bg-[#F5F5F6] hover:bg-gray-200 text-[#282C3F] px-3 py-1.5 rounded-full"
                >
                  <Search className="w-3 h-3" /> &ldquo;{searchQuery}&rdquo;
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              {selectedCategories.map((c) => (
                <button
                  key={`cat-${c}`}
                  type="button"
                  onClick={() =>
                    toggleSelection(c, selectedCategories, setSelectedCategories)
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-semibold bg-[#F5F5F6] hover:bg-gray-200 text-[#282C3F] px-3 py-1.5 rounded-full"
                >
                  {c} <X className="w-3.5 h-3.5" />
                </button>
              ))}
              {selectedSubCategory && (
                <button
                  type="button"
                  onClick={() => setSelectedSubCategory("")}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold bg-[#F5F5F6] hover:bg-gray-200 text-[#282C3F] px-3 py-1.5 rounded-full"
                >
                  {selectedSubCategory} <X className="w-3.5 h-3.5" />
                </button>
              )}
              {selectedGenders.map((g) => (
                <button
                  key={`gen-${g}`}
                  type="button"
                  onClick={() =>
                    toggleSelection(g, selectedGenders, setSelectedGenders)
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-semibold bg-[#F5F5F6] hover:bg-gray-200 text-[#282C3F] px-3 py-1.5 rounded-full"
                >
                  {g} <X className="w-3.5 h-3.5" />
                </button>
              ))}
              {selectedBrands.map((b) => (
                <button
                  key={`brand-${b}`}
                  type="button"
                  onClick={() =>
                    toggleSelection(b, selectedBrands, setSelectedBrands)
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-semibold bg-[#F5F5F6] hover:bg-gray-200 text-[#282C3F] px-3 py-1.5 rounded-full"
                >
                  {b} <X className="w-3.5 h-3.5" />
                </button>
              ))}
              {selectedSizes.map((s) => (
                <button
                  key={`size-${s}`}
                  type="button"
                  onClick={() =>
                    toggleSelection(s, selectedSizes, setSelectedSizes)
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-semibold bg-[#F5F5F6] hover:bg-gray-200 text-[#282C3F] px-3 py-1.5 rounded-full"
                >
                  Size: {s} <X className="w-3.5 h-3.5" />
                </button>
              ))}
              {selectedColors.map((col) => (
                <button
                  key={`col-${col}`}
                  type="button"
                  onClick={() =>
                    toggleSelection(col, selectedColors, setSelectedColors)
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-semibold bg-[#F5F5F6] hover:bg-gray-200 text-[#282C3F] px-3 py-1.5 rounded-full"
                >
                  {col} <X className="w-3.5 h-3.5" />
                </button>
              ))}
              {maxPrice < maxCatalogPrice && (
                <button
                  type="button"
                  onClick={() => setMaxPrice(maxCatalogPrice)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold bg-[#F5F5F6] hover:bg-gray-200 text-[#282C3F] px-3 py-1.5 rounded-full"
                >
                  Under {formatINR(maxPrice)} <X className="w-3.5 h-3.5" />
                </button>
              )}
              {minDiscount > 0 && (
                <button
                  type="button"
                  onClick={() => setMinDiscount(0)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold bg-[#F5F5F6] hover:bg-gray-200 text-[#282C3F] px-3 py-1.5 rounded-full"
                >
                  {minDiscount}%+ OFF <X className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={clearAllFilters}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#FF3F6C] hover:underline ml-1"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Clear All
              </button>
            </div>
          )}

          {/* Product Grid or Empty State */}
          {filteredProducts.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6">
              {filteredProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          ) : (
            <div className="py-20 text-center border border-dashed border-gray-300 rounded-sm">
              <p className="text-lg font-bold text-[#282C3F]">
                No matching styles found
              </p>
              <p className="text-sm text-[#535766] mt-1">
                Try adjusting or clearing some of your active filters.
              </p>
              <button
                type="button"
                onClick={clearAllFilters}
                className="mt-5 px-6 py-2.5 bg-[#FF3F6C] hover:bg-[#e6325d] text-white text-xs font-extrabold uppercase tracking-wider rounded-xs"
              >
                Reset All Filters
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Collapsible Filter Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileFiltersOpen(false)}
          />
          <div className="relative w-80 max-w-[85vw] bg-white h-full shadow-2xl flex flex-col z-10">
            <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between">
              <span className="text-sm font-extrabold uppercase tracking-wider text-[#282C3F]">
                Filters
              </span>
              <div className="flex items-center gap-4">
                {activeFilterCount > 0 && (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="text-xs font-extrabold uppercase text-[#FF3F6C]"
                  >
                    Clear All
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(false)}
                  aria-label="Close filters"
                >
                  <X className="w-5 h-5 text-[#282C3F]" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-5">
              {renderFilterSections()}
            </div>

            <div className="p-4 border-t border-gray-200 bg-white">
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="w-full py-3 bg-[#FF3F6C] text-white text-xs font-extrabold uppercase tracking-wider rounded-xs"
              >
                Show {filteredProducts.length} Results
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}