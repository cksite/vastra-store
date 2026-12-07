"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  Search,
  Heart,
  ShoppingBag,
  User,
  Menu,
  X,
  ChevronRight,
  LogOut,
  Package,
  LayoutDashboard,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useStore } from "@/context/StoreContext";
import { MEGA_MENU_CATEGORIES, STORE_NAME, formatINR } from "@/lib/utils";
import { Product } from "@/types";

export default function Navbar() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const { user, profile, cartCount, wishlistCount, signOut } = useStore();

  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  // Live search state
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<Product[]>([]);
  const [searchFocused, setSearchFocused] = useState(false);
  const [searching, setSearching] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  // Close search dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Debounced live search against Supabase
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setSearching(false);
      return;
    }

    setSearching(true);
    const timer = setTimeout(async () => {
      const { data } = await supabase
        .from("products")
        .select("*")
        .or(
          `title.ilike.%${trimmed}%,brand.ilike.%${trimmed}%,category.ilike.%${trimmed}%,sub_category.ilike.%${trimmed}%`
        )
        .limit(6);

      setSuggestions((data as Product[]) || []);
      setSearching(false);
    }, 250);

    return () => clearTimeout(timer);
  }, [query, supabase]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    setSearchFocused(false);
    setMobileMenuOpen(false);
    router.push(`/products?q=${encodeURIComponent(trimmed)}`);
  };

  return (
    <header className="sticky top-0 z-40 bg-white shadow-[0_4px_12px_0_rgba(0,0,0,0.05)]">
      <div className="max-w-[1440px] mx-auto px-4 lg:px-8 h-16 lg:h-20 flex items-center justify-between gap-4">
        {/* Left: Mobile Menu Button + Brand Logo */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open menu"
            className="lg:hidden p-1.5 text-[#282C3F] hover:text-[#FF3F6C]"
          >
            <Menu className="w-6 h-6" />
          </button>

          <Link href="/" className="flex items-center gap-2 shrink-0 group">
            <div className="w-9 h-9 rounded-md bg-gradient-to-br from-[#FF3F6C] to-[#FF905A] flex items-center justify-center text-white font-extrabold text-xl tracking-tight shadow-sm group-hover:scale-105 transition-transform">
              {STORE_NAME.charAt(0).toUpperCase()}
            </div>
            <span className="font-extrabold text-xl lg:text-2xl tracking-wider uppercase text-[#282C3F]">
              {STORE_NAME}
            </span>
          </Link>
        </div>

        {/* Center-Left: Desktop Mega-Menu Navigation */}
        <nav className="hidden lg:flex items-center h-full">
          {MEGA_MENU_CATEGORIES.map((cat) => (
            <div
              key={cat.name}
              className="relative h-full flex items-center"
              onMouseEnter={() => setActiveMenu(cat.name)}
              onMouseLeave={() => setActiveMenu(null)}
            >
              <Link
                href={cat.href}
                className="px-3.5 h-full flex items-center text-[13px] font-bold uppercase tracking-wide text-[#282C3F] border-b-[3px] border-transparent hover:border-[#FF3F6C] transition-colors"
                style={{
                  borderBottomColor:
                    activeMenu === cat.name ? cat.accentColor : "transparent",
                }}
              >
                {cat.name}
              </Link>

              {/* Mega Menu Dropdown */}
              {activeMenu === cat.name && (
                <div className="absolute top-full left-0 w-[440px] bg-white shadow-2xl border border-gray-100 rounded-b-md p-6 grid grid-cols-2 gap-6 z-50">
                  {cat.columns.map((col) => (
                    <div key={col.heading}>
                      <p
                        className="text-xs font-extrabold uppercase tracking-wider mb-3"
                        style={{ color: cat.accentColor }}
                      >
                        {col.heading}
                      </p>
                      <ul className="space-y-2">
                        {col.links.map((item) => (
                          <li key={item.label}>
                            <Link
                              href={item.href}
                              onClick={() => setActiveMenu(null)}
                              className="text-sm text-[#535766] hover:text-[#282C3F] hover:font-bold transition-all block"
                            >
                              {item.label}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </nav>

        {/* Center-Right: Live Search Bar */}
        <div
          ref={searchRef}
          className="hidden md:block relative flex-1 max-w-md lg:max-w-lg"
        >
          <form onSubmit={handleSearchSubmit} className="relative">
            <Search className="w-4 h-4 text-[#696E79] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search for products, brands and more"
              className="w-full bg-[#F5F5F6] focus:bg-white border border-transparent focus:border-gray-300 rounded-sm pl-10 pr-9 py-2.5 text-sm text-[#282C3F] placeholder-[#696E79] outline-none transition-all"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setSuggestions([]);
                }}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </form>

          {/* Instant Search Dropdown */}
          {searchFocused && query.trim().length >= 2 && (
            <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-sm shadow-xl z-50 overflow-hidden">
              {searching ? (
                <div className="p-4 text-xs text-gray-500">Searching...</div>
              ) : suggestions.length > 0 ? (
                <div>
                  {suggestions.map((item) => (
                    <Link
                      key={item.id}
                      href={`/products/${item.slug}`}
                      onClick={() => {
                        setSearchFocused(false);
                        setQuery("");
                      }}
                      className="flex items-center gap-3 px-4 py-2.5 hover:bg-[#F5F5F6] transition-colors border-b border-gray-50 last:border-none"
                    >
                      <div className="relative w-10 h-12 rounded-sm overflow-hidden bg-gray-100 shrink-0">
                        <Image
                          src={item.images[0]}
                          alt={item.title}
                          fill
                          sizes="40px"
                          className="object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-[#282C3F] truncate">
                          {item.brand}
                        </p>
                        <p className="text-xs text-[#535766] truncate">
                          {item.title}
                        </p>
                      </div>
                      <span className="text-xs font-bold text-[#282C3F] shrink-0">
                        {formatINR(item.price)}
                      </span>
                    </Link>
                  ))}
                  <button
                    type="button"
                    onClick={handleSearchSubmit}
                    className="w-full py-2.5 text-xs font-bold text-[#FF3F6C] bg-pink-50/60 hover:bg-pink-50 text-center uppercase tracking-wide"
                  >
                    View all results for &ldquo;{query.trim()}&rdquo;
                  </button>
                </div>
              ) : (
                <div className="p-4 text-xs text-gray-500">
                  No matching products found for &ldquo;{query.trim()}&rdquo;.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Profile, Wishlist & Bag Actions */}
        <div className="flex items-center gap-5 lg:gap-6 shrink-0">
          {/* Profile Dropdown */}
          <div
            className="relative"
            onMouseEnter={() => setProfileMenuOpen(true)}
            onMouseLeave={() => setProfileMenuOpen(false)}
          >
            <Link
              href={user ? "/profile" : "/auth"}
              className="flex flex-col items-center text-[#282C3F] hover:text-[#FF3F6C] transition-colors py-1"
            >
              <User className="w-5 h-5" />
              <span className="hidden sm:block text-[11px] font-bold mt-0.5">
                {user ? profile?.full_name?.split(" ")[0] || "Profile" : "Profile"}
              </span>
            </Link>

            {profileMenuOpen && (
              <div className="absolute right-0 top-full w-60 bg-white shadow-2xl border border-gray-100 rounded-sm p-4 z-50">
                {user ? (
                  <>
                    <p className="text-sm font-bold text-[#282C3F] truncate">
                      Hello, {profile?.full_name || "Shopper"}
                    </p>
                    <p className="text-xs text-[#535766] truncate mb-3">
                      {user.email}
                    </p>
                    <div className="border-t border-gray-100 pt-2.5 space-y-2 text-sm">
                      <Link
                        href="/profile"
                        className="flex items-center gap-2 text-[#535766] hover:text-[#282C3F] hover:font-semibold"
                      >
                        <User className="w-4 h-4" /> My Profile
                      </Link>
                      <Link
                        href="/orders"
                        className="flex items-center gap-2 text-[#535766] hover:text-[#282C3F] hover:font-semibold"
                      >
                        <Package className="w-4 h-4" /> My Orders
                      </Link>
                      {profile?.role === "admin" && (
                        <Link
                          href="/admin"
                          className="flex items-center gap-2 text-[#FF3F6C] font-semibold hover:underline"
                        >
                          <LayoutDashboard className="w-4 h-4" /> Admin Dashboard
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={signOut}
                        className="w-full flex items-center gap-2 text-left text-[#535766] hover:text-red-600 pt-2 border-t border-gray-100"
                      >
                        <LogOut className="w-4 h-4" /> Logout
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <p className="text-sm font-bold text-[#282C3F]">Welcome</p>
                    <p className="text-xs text-[#535766] mt-0.5 mb-3">
                      To access account and manage orders
                    </p>
                    <Link
                      href="/auth"
                      className="block w-full text-center py-2 px-4 border border-gray-200 hover:border-[#FF3F6C] text-xs font-extrabold uppercase tracking-wide text-[#FF3F6C] rounded-sm transition-colors"
                    >
                      Login / Signup
                    </Link>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Wishlist */}
          <Link
            href="/wishlist"
            className="relative flex flex-col items-center text-[#282C3F] hover:text-[#FF3F6C] transition-colors"
          >
            <div className="relative">
              <Heart className="w-5 h-5" />
              {wishlistCount > 0 && (
                <span className="absolute -top-2 -right-2.5 bg-[#FF3F6C] text-white text-[10px] font-bold min-w-[18px] h-[18px] rounded-full flex items-center justify-center px-1">
                  {wishlistCount}
                </span>
              )}
            </div>
            <span className="hidden sm:block text-[11px] font-bold mt-0.5">
              Wishlist
            </span>
          </Link>

          {/* Shopping Bag */}
          <Link
            href="/cart"
            className="relative flex flex-col items-center text-[#282C3F] hover:text-[#FF3F6C] transition-colors"
          >
            <div className="relative">
              <ShoppingBag className="w-5 h-5" />
              {cartCount > 0 && (
                <span className="absolute -top-2 -right-2.5 bg-[#FF3F6C] text-white text-[10px] font-bold min-w-[18px] h-[18px] rounded-full flex items-center justify-center px-1">
                  {cartCount}
                </span>
              )}
            </div>
            <span className="hidden sm:block text-[11px] font-bold mt-0.5">
              Bag
            </span>
          </Link>
        </div>
      </div>

      {/* Mobile Search Bar */}
      <div className="md:hidden px-4 pb-3">
        <form onSubmit={handleSearchSubmit} className="relative">
          <Search className="w-4 h-4 text-[#696E79] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search brands, shirts, kurtas, sneakers..."
            className="w-full bg-[#F5F5F6] rounded-sm pl-10 pr-4 py-2 text-sm text-[#282C3F] placeholder-[#696E79] outline-none"
          />
        </form>
      </div>

      {/* Mobile Slide-Out Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-white h-full shadow-2xl flex flex-col z-10">
            <div className="p-4 bg-[#282C3F] text-white flex items-center justify-between">
              <div>
                <p className="font-extrabold uppercase tracking-wider text-base">
                  {STORE_NAME}
                </p>
                <p className="text-xs text-gray-300">
                  {user ? profile?.full_name || user.email : "Guest Shopper"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-2">
              {MEGA_MENU_CATEGORIES.map((cat) => (
                <Link
                  key={cat.name}
                  href={cat.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-between px-5 py-3.5 text-sm font-bold text-[#282C3F] border-b border-gray-100 hover:bg-gray-50"
                >
                  <span>{cat.name}</span>
                  <ChevronRight className="w-4 h-4 text-gray-400" />
                </Link>
              ))}

              <div className="mt-4 px-5 space-y-3 text-sm">
                <Link
                  href="/orders"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block text-[#535766] font-semibold"
                >
                  My Orders
                </Link>
                <Link
                  href="/wishlist"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block text-[#535766] font-semibold"
                >
                  Wishlist ({wishlistCount})
                </Link>
                {profile?.role === "admin" && (
                  <Link
                    href="/admin"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block text-[#FF3F6C] font-bold"
                  >
                    Admin Dashboard
                  </Link>
                )}
              </div>
            </div>

            <div className="p-4 border-t border-gray-100">
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    signOut();
                    setMobileMenuOpen(false);
                  }}
                  className="w-full py-2.5 text-sm font-bold text-[#FF3F6C] border border-[#FF3F6C] rounded-sm"
                >
                  LOGOUT
                </button>
              ) : (
                <Link
                  href="/auth"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block w-full text-center py-2.5 text-sm font-bold text-white bg-[#FF3F6C] rounded-sm"
                >
                  LOGIN / SIGNUP
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}