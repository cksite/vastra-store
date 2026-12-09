"use client";

import React, { useEffect, useState, useMemo, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  LayoutDashboard,
  Package,
  ShoppingBag,
  IndianRupee,
  Plus,
  Pencil,
  Trash2,
  Search,
  ShieldAlert,
  Clock,
  ExternalLink,
  Users,
  Store,
  AlertTriangle,
  Tag,
  Image as ImageIcon,
  Wallet,
  Building2,
  UserPlus,
  Mail,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useStore } from "@/context/StoreContext";
import {
  Banner,
  Coupon,
  EmailLog,
  Order,
  Product,
  SellerApplication,
  SellerStore,
  UserProfile,
  UserRole,
} from "@/types";
import { formatINR } from "@/lib/utils";
import { triggerStorefrontRevalidate } from "@/lib/notifyClient";
import ProductFormModal from "@/components/admin/ProductFormModal";
import AdminOrdersTab from "@/components/admin/AdminOrdersTab";
import AdminCouponsTab from "@/components/admin/AdminCouponsTab";
import AdminBannersTab from "@/components/admin/AdminBannersTab";
import AdminApplicationsTab from "@/components/admin/AdminApplicationsTab";
import SellerStoreSettingsTab from "@/components/admin/SellerStoreSettingsTab";
import AdminPayoutsTab from "@/components/admin/AdminPayoutsTab";
import AdminEmailsTab from "@/components/admin/AdminEmailsTab";

function hasLowOrNoStock(product: Product): boolean {
  const entries = Object.values(product.sizes || {});
  if (entries.length === 0) return true;
  return entries.some((qty) => (Number(qty) || 0) <= 3);
}

type AdminTab =
  | "products"
  | "orders"
  | "payouts"
  | "store"
  | "applications"
  | "coupons"
  | "banners"
  | "emails"
  | "users";

export default function AdminDashboardPage() {
  const supabase = useMemo(() => createClient(), []);
  const { user, profile, authLoading, showToast } = useStore();

  const [activeTab, setActiveTab] = useState<AdminTab>("products");
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [emailLogs, setEmailLogs] = useState<EmailLog[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [applications, setApplications] = useState<SellerApplication[]>([]);
  const [sellerStores, setSellerStores] = useState<SellerStore[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  const [productSearch, setProductSearch] = useState("");
  const [onlyLowStock, setOnlyLowStock] = useState(false);
  const [userSearch, setUserSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [updatingRoleId, setUpdatingRoleId] = useState<string | null>(null);

  const isAdmin = Boolean(user && profile?.role === "admin");
  const isSeller = Boolean(user && profile?.role === "seller");
  const hasDashboardAccess = isAdmin || isSeller;

  const fetchDashboardData = useCallback(async () => {
    if (!user) return;
    setLoadingData(true);

    let productQuery = supabase
      .from("products")
      .select("*")
      .order("created_at", { ascending: false });

    let orderQuery = supabase
      .from("orders")
      .select("*, order_items(*)")
      .order("created_at", { ascending: false });

    if (isSeller) {
      productQuery = productQuery.eq("seller_id", user.id);
      orderQuery = orderQuery.eq("seller_id", user.id);
    }

    const [
      prodRes,
      ordRes,
      storesRes,
      usersRes,
      appsRes,
      couponsRes,
      bannersRes,
      emailsRes,
    ] = await Promise.all([
      productQuery,
      orderQuery,
      supabase.from("seller_stores").select("*"),
      isAdmin
        ? supabase
            .from("profiles")
            .select("*")
            .order("created_at", { ascending: false })
        : Promise.resolve({ data: [] }),
      isAdmin
        ? supabase
            .from("seller_applications")
            .select("*")
            .order("created_at", { ascending: false })
        : Promise.resolve({ data: [] }),
      isAdmin
        ? supabase
            .from("coupons")
            .select("*")
            .order("created_at", { ascending: false })
        : Promise.resolve({ data: [] }),
      isAdmin
        ? supabase
            .from("banners")
            .select("*")
            .order("sort_order", { ascending: true })
        : Promise.resolve({ data: [] }),
      isAdmin
        ? supabase
            .from("email_logs")
            .select("*")
            .order("created_at", { ascending: false })
            .limit(200)
        : Promise.resolve({ data: [] }),
    ]);

    setProducts((prodRes.data as Product[]) || []);
    setOrders((ordRes.data as Order[]) || []);
    setSellerStores((storesRes.data as SellerStore[]) || []);
    setAllUsers((usersRes.data as UserProfile[]) || []);
    setApplications((appsRes.data as SellerApplication[]) || []);
    setCoupons((couponsRes.data as Coupon[]) || []);
    setBanners((bannersRes.data as Banner[]) || []);
    setEmailLogs((emailsRes.data as EmailLog[]) || []);
    setLoadingData(false);
  }, [supabase, user, isAdmin, isSeller]);

  useEffect(() => {
    if (!authLoading && hasDashboardAccess) {
      fetchDashboardData();
    } else if (!authLoading) {
      setLoadingData(false);
    }
  }, [authLoading, hasDashboardAccess, fetchDashboardData]);

  const sellerStoresMap = useMemo(() => {
    const map: Record<string, SellerStore> = {};
    for (const s of sellerStores) {
      map[s.seller_id] = s;
    }
    return map;
  }, [sellerStores]);

  const usersMap = useMemo(() => {
    const map: Record<string, UserProfile> = {};
    for (const u of allUsers) {
      map[u.id] = u;
    }
    return map;
  }, [allUsers]);

  const ownStore = user ? sellerStoresMap[user.id] || null : null;

  const pendingAppsCount = useMemo(
    () => applications.filter((a) => a.status === "pending").length,
    [applications]
  );

  const handleDeleteProduct = async (product: Product) => {
    const confirmed = window.confirm(
      `Delete "${product.brand} — ${product.title}"? This cannot be undone.`
    );
    if (!confirmed) return;

    setDeletingId(product.id);
    const { error } = await supabase
      .from("products")
      .delete()
      .eq("id", product.id);
    setDeletingId(null);

    if (error) {
      showToast(`Could not delete product: ${error.message}`, "error");
      return;
    }

    setProducts((prev) => prev.filter((p) => p.id !== product.id));
    showToast("Product deleted", "info");
    triggerStorefrontRevalidate(product.slug);
  };

  const handleRoleChange = async (
    targetUser: UserProfile,
    newRole: UserRole
  ) => {
    if (targetUser.id === user?.id) {
      showToast("You cannot change your own Super Admin role.", "error");
      return;
    }
    setUpdatingRoleId(targetUser.id);
    const { error } = await supabase
      .from("profiles")
      .update({ role: newRole, updated_at: new Date().toISOString() })
      .eq("id", targetUser.id);
    setUpdatingRoleId(null);

    if (error) {
      showToast(`Could not update role: ${error.message}`, "error");
      return;
    }

    setAllUsers((prev) =>
      prev.map((u) => (u.id === targetUser.id ? { ...u, role: newRole } : u))
    );
    showToast(
      `${targetUser.full_name || targetUser.email} is now a ${
        newRole === "seller" ? "Shopkeeper (Seller)" : newRole
      }`
    );
  };

  const lowStockCount = useMemo(
    () => products.filter(hasLowOrNoStock).length,
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (onlyLowStock && !hasLowOrNoStock(p)) return false;
      if (q) {
        return `${p.brand} ${p.title} ${p.category} ${p.sub_category}`
          .toLowerCase()
          .includes(q);
      }
      return true;
    });
  }, [products, productSearch, onlyLowStock]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return allUsers;
    return allUsers.filter((u) =>
      `${u.full_name} ${u.email} ${u.role}`.toLowerCase().includes(q)
    );
  }, [allUsers, userSearch]);

  const totalRevenue = useMemo(() => {
    return orders
      .filter((o) => o.status !== "Cancelled")
      .reduce((sum, o) => {
        if (isSeller) {
          return sum + Math.max(0, o.subtotal - o.discount_amount);
        }
        return sum + o.total_amount;
      }, 0);
  }, [orders, isSeller]);

  const activeOrdersCount = useMemo(
    () =>
      orders.filter(
        (o) => o.status !== "Delivered" && o.status !== "Cancelled"
      ).length,
    [orders]
  );

  if (authLoading || (hasDashboardAccess && loadingData)) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-24 text-center text-sm text-gray-500">
        Loading Dashboard...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-24 text-center">
        <ShieldAlert className="w-12 h-12 text-[#FF3F6C] mx-auto mb-4" />
        <h1 className="text-xl font-extrabold text-[#282C3F]">
          Seller / Admin Login Required
        </h1>
        <p className="text-sm text-[#535766] mt-2">
          Please sign in with your shopkeeper or administrator account to access
          this panel.
        </p>
        <Link
          href="/auth?redirect=/admin"
          className="inline-block mt-6 px-7 py-3 bg-[#FF3F6C] hover:bg-[#e6325d] text-white text-xs font-extrabold uppercase tracking-wider rounded-xs"
        >
          Go to Login
        </Link>
      </div>
    );
  }

  if (!hasDashboardAccess) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center">
        <ShieldAlert className="w-12 h-12 text-amber-500 mx-auto mb-4" />
        <h1 className="text-xl font-extrabold text-[#282C3F]">
          Seller / Admin Access Restricted
        </h1>
        <p className="text-sm text-[#535766] mt-2">
          Signed in as <strong>{user.email}</strong> (Customer account). Want to
          sell your clothing collection on our marketplace?
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/sell"
            className="px-6 py-2.5 bg-[#FF3F6C] hover:bg-[#e6325d] text-white text-xs font-extrabold uppercase tracking-wider rounded-xs"
          >
            Apply as a Shopkeeper
          </Link>
          <Link
            href="/"
            className="px-6 py-2.5 border border-gray-300 text-xs font-extrabold uppercase tracking-wider text-[#282C3F] rounded-xs"
          >
            Back to Storefront
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1360px] mx-auto px-4 lg:px-8 py-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-gray-200 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-sm bg-[#282C3F] text-white flex items-center justify-center">
            {isAdmin ? (
              <LayoutDashboard className="w-5 h-5" />
            ) : (
              <Store className="w-5 h-5" />
            )}
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#282C3F]">
              {isAdmin
                ? "Super Admin Dashboard"
                : ownStore?.shop_name || "Shopkeeper Seller Panel"}
            </h1>
            <p className="text-xs text-[#535766]">
              {isAdmin
                ? "Manage shopkeepers, approvals, catalog, promo codes, banners, emails & payouts"
                : "Manage your clothing inventory, orders, store profile & payouts"}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingProduct(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#FF3F6C] hover:bg-[#e6325d] text-white text-xs font-extrabold uppercase tracking-wider rounded-xs shadow-sm cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Add New Product
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div className="p-5 bg-white border border-gray-200 rounded-sm">
          <div className="flex items-center justify-between text-[#7E818C] text-xs font-bold uppercase">
            <span>{isSeller ? "Your Sales" : "Total Revenue"}</span>
            <IndianRupee className="w-4 h-4 text-[#14958F]" />
          </div>
          <p className="text-2xl font-extrabold text-[#282C3F] mt-2">
            {formatINR(totalRevenue)}
          </p>
          <p className="text-[11px] text-[#7E818C] mt-0.5">
            Excluding cancelled orders
          </p>
        </div>

        <div className="p-5 bg-white border border-gray-200 rounded-sm">
          <div className="flex items-center justify-between text-[#7E818C] text-xs font-bold uppercase">
            <span>{isSeller ? "Your Orders" : "Total Orders"}</span>
            <ShoppingBag className="w-4 h-4 text-[#FF3F6C]" />
          </div>
          <p className="text-2xl font-extrabold text-[#282C3F] mt-2">
            {orders.length}
          </p>
          <p className="text-[11px] text-[#7E818C] mt-0.5">All-time orders</p>
        </div>

        <div className="p-5 bg-white border border-gray-200 rounded-sm">
          <div className="flex items-center justify-between text-[#7E818C] text-xs font-bold uppercase">
            <span>In-Progress</span>
            <Clock className="w-4 h-4 text-[#FF905A]" />
          </div>
          <p className="text-2xl font-extrabold text-[#282C3F] mt-2">
            {activeOrdersCount}
          </p>
          <p className="text-[11px] text-[#7E818C] mt-0.5">Awaiting delivery</p>
        </div>

        <div className="p-5 bg-white border border-gray-200 rounded-sm">
          <div className="flex items-center justify-between text-[#7E818C] text-xs font-bold uppercase">
            <span>Low-Stock Alerts</span>
            <AlertTriangle
              className={`w-4 h-4 ${
                lowStockCount > 0 ? "text-amber-600" : "text-[#03A685]"
              }`}
            />
          </div>
          <p className="text-2xl font-extrabold text-[#282C3F] mt-2">
            {lowStockCount}
          </p>
          <p className="text-[11px] text-[#7E818C] mt-0.5">
            Products with size ≤ 3 left
          </p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-5 border-b border-gray-200 mb-6">
        <button
          type="button"
          onClick={() => setActiveTab("products")}
          className={`pb-3 text-xs sm:text-sm font-extrabold uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${
            activeTab === "products"
              ? "border-[#FF3F6C] text-[#FF3F6C]"
              : "border-transparent text-[#535766] hover:text-[#282C3F]"
          }`}
        >
          {isSeller ? "My Products" : "Products"} ({products.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("orders")}
          className={`pb-3 text-xs sm:text-sm font-extrabold uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${
            activeTab === "orders"
              ? "border-[#FF3F6C] text-[#FF3F6C]"
              : "border-transparent text-[#535766] hover:text-[#282C3F]"
          }`}
        >
          {isSeller ? "My Orders" : "Orders"} ({orders.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("payouts")}
          className={`pb-3 text-xs sm:text-sm font-extrabold uppercase tracking-wider border-b-2 transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
            activeTab === "payouts"
              ? "border-[#FF3F6C] text-[#FF3F6C]"
              : "border-transparent text-[#535766] hover:text-[#282C3F]"
          }`}
        >
          <Wallet className="w-4 h-4" /> Payouts
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("store")}
          className={`pb-3 text-xs sm:text-sm font-extrabold uppercase tracking-wider border-b-2 transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
            activeTab === "store"
              ? "border-[#FF3F6C] text-[#FF3F6C]"
              : "border-transparent text-[#535766] hover:text-[#282C3F]"
          }`}
        >
          <Building2 className="w-4 h-4" /> Store Profile
        </button>

        {isAdmin && (
          <>
            <button
              type="button"
              onClick={() => setActiveTab("applications")}
              className={`pb-3 text-xs sm:text-sm font-extrabold uppercase tracking-wider border-b-2 transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                activeTab === "applications"
                  ? "border-[#FF3F6C] text-[#FF3F6C]"
                  : "border-transparent text-[#535766] hover:text-[#282C3F]"
              }`}
            >
              <UserPlus className="w-4 h-4" /> Applications
              {pendingAppsCount > 0 && (
                <span className="bg-[#FF3F6C] text-white text-[10px] font-extrabold px-1.5 py-0.5 rounded-full">
                  {pendingAppsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("coupons")}
              className={`pb-3 text-xs sm:text-sm font-extrabold uppercase tracking-wider border-b-2 transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                activeTab === "coupons"
                  ? "border-[#FF3F6C] text-[#FF3F6C]"
                  : "border-transparent text-[#535766] hover:text-[#282C3F]"
              }`}
            >
              <Tag className="w-4 h-4" /> Coupons ({coupons.length})
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("banners")}
              className={`pb-3 text-xs sm:text-sm font-extrabold uppercase tracking-wider border-b-2 transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                activeTab === "banners"
                  ? "border-[#FF3F6C] text-[#FF3F6C]"
                  : "border-transparent text-[#535766] hover:text-[#282C3F]"
              }`}
            >
              <ImageIcon className="w-4 h-4" /> Banners ({banners.length})
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("emails")}
              className={`pb-3 text-xs sm:text-sm font-extrabold uppercase tracking-wider border-b-2 transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                activeTab === "emails"
                  ? "border-[#FF3F6C] text-[#FF3F6C]"
                  : "border-transparent text-[#535766] hover:text-[#282C3F]"
              }`}
            >
              <Mail className="w-4 h-4" /> Emails ({emailLogs.length})
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("users")}
              className={`pb-3 text-xs sm:text-sm font-extrabold uppercase tracking-wider border-b-2 transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                activeTab === "users"
                  ? "border-[#FF3F6C] text-[#FF3F6C]"
                  : "border-transparent text-[#535766] hover:text-[#282C3F]"
              }`}
            >
              <Users className="w-4 h-4" /> Users ({allUsers.length})
            </button>
          </>
        )}
      </div>

      {/* Tab 1: Products */}
      {activeTab === "products" && (
        <div className="space-y-4">
          {lowStockCount > 0 && (
            <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xs flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950">
              <span className="font-bold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                {lowStockCount} product{lowStockCount === 1 ? "" : "s"} have
                sizes running low (≤ 3 units) or sold out.
              </span>
              <button
                type="button"
                onClick={() => setOnlyLowStock((prev) => !prev)}
                className="font-extrabold uppercase text-[#FF3F6C] underline cursor-pointer"
              >
                {onlyLowStock ? "Show All Products" : "Filter Low Stock Only"}
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="Search products by brand, title, or category..."
                className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs pl-9 pr-3 py-2 text-sm outline-none bg-white"
              />
            </div>

            {onlyLowStock && (
              <button
                type="button"
                onClick={() => setOnlyLowStock(false)}
                className="px-3 py-2 bg-amber-100 text-amber-900 text-xs font-extrabold rounded-xs cursor-pointer"
              >
                Showing Low Stock Only ×
              </button>
            )}
          </div>

          {filteredProducts.length === 0 ? (
            <div className="py-16 text-center border border-dashed border-gray-300 rounded-sm bg-white">
              <Package className="w-10 h-10 text-gray-300 mx-auto mb-3" />
              <p className="text-sm font-bold text-[#282C3F]">
                No matching products found
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto border border-gray-200 rounded-sm bg-white">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#FAFBFC] border-b border-gray-200 text-[11px] font-extrabold uppercase tracking-wider text-[#535766]">
                    <th className="py-3.5 px-4">Product</th>
                    <th className="py-3.5 px-4">Category</th>
                    <th className="py-3.5 px-4">Price / MRP</th>
                    <th className="py-3.5 px-4">Stock by Size</th>
                    <th className="py-3.5 px-4">Tags</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {filteredProducts.map((p) => {
                    const totalStock = Object.values(p.sizes || {}).reduce(
                      (sum, qty) => sum + (Number(qty) || 0),
                      0
                    );

                    return (
                      <tr key={p.id} className="hover:bg-gray-50/70">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <div className="relative w-11 h-14 rounded-xs overflow-hidden bg-gray-100 shrink-0">
                              <Image
                                src={p.images[0]}
                                alt={p.title}
                                fill
                                sizes="44px"
                                className="object-cover"
                              />
                            </div>
                            <div className="min-w-0 max-w-xs">
                              <p className="font-bold text-[#282C3F] truncate">
                                {p.brand}
                              </p>
                              <p className="text-xs text-[#535766] truncate">
                                {p.title}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="py-3 px-4 text-xs">
                          <span className="font-bold text-[#282C3F] block">
                            {p.category}
                          </span>
                          <span className="text-[#7E818C]">
                            {p.sub_category} · {p.gender}
                          </span>
                        </td>

                        <td className="py-3 px-4 text-xs">
                          <span className="font-extrabold text-[#282C3F] text-sm">
                            {formatINR(p.price)}
                          </span>
                          <div className="text-[#7E818C]">
                            <span className="line-through">
                              {formatINR(p.mrp)}
                            </span>{" "}
                            <span className="text-[#FF905A] font-bold">
                              ({p.discount_percent}%)
                            </span>
                          </div>
                        </td>

                        <td className="py-3 px-4 text-xs">
                          <span
                            className={`font-extrabold block mb-1 ${
                              totalStock === 0
                                ? "text-red-600"
                                : totalStock < 10
                                ? "text-amber-600"
                                : "text-[#03A685]"
                            }`}
                          >
                            {totalStock === 0
                              ? "OUT OF STOCK"
                              : `${totalStock} total`}
                          </span>
                          <div className="flex flex-wrap gap-1">
                            {Object.entries(p.sizes || {}).map(([sz, q]) => {
                              const qty = Number(q) || 0;
                              const badgeClass =
                                qty === 0
                                  ? "bg-red-100 text-red-700"
                                  : qty <= 3
                                  ? "bg-amber-100 text-amber-800"
                                  : "bg-gray-100 text-[#535766]";
                              return (
                                <span
                                  key={sz}
                                  className={`px-1.5 py-0.5 rounded-xs text-[10px] font-bold ${badgeClass}`}
                                >
                                  {sz}:{qty}
                                </span>
                              );
                            })}
                          </div>
                        </td>

                        <td className="py-3 px-4">
                          <div className="flex flex-wrap gap-1">
                            {p.is_trending && (
                              <span className="px-2 py-0.5 bg-pink-50 text-[#FF3F6C] text-[10px] font-extrabold uppercase rounded-xs">
                                Trending
                              </span>
                            )}
                            {p.is_deal_of_day && (
                              <span className="px-2 py-0.5 bg-amber-50 text-amber-700 text-[10px] font-extrabold uppercase rounded-xs">
                                Deal
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Link
                              href={`/products/${p.slug}`}
                              target="_blank"
                              aria-label="View product on storefront"
                              className="p-2 text-gray-500 hover:text-[#282C3F] border border-gray-200 rounded-xs"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </Link>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingProduct(p);
                                setModalOpen(true);
                              }}
                              aria-label="Edit product"
                              className="p-2 text-blue-600 hover:bg-blue-50 border border-gray-200 rounded-xs cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={deletingId === p.id}
                              onClick={() => handleDeleteProduct(p)}
                              aria-label="Delete product"
                              className="p-2 text-red-600 hover:bg-red-50 border border-gray-200 rounded-xs disabled:opacity-40 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Orders */}
      {activeTab === "orders" && (
        <AdminOrdersTab
          orders={orders}
          onRefresh={fetchDashboardData}
          onOrderUpdated={(updated) =>
            setOrders((prev) =>
              prev.map((o) => (o.id === updated.id ? updated : o))
            )
          }
        />
      )}

      {/* Tab 3: Payouts & Settlements */}
      {activeTab === "payouts" && (
        <AdminPayoutsTab
          orders={orders}
          isAdmin={isAdmin}
          sellerStoresMap={sellerStoresMap}
          usersMap={usersMap}
          ownStore={ownStore}
          onGoToStoreSettings={() => setActiveTab("store")}
          onOrderUpdated={(updated) =>
            setOrders((prev) =>
              prev.map((o) => (o.id === updated.id ? updated : o))
            )
          }
        />
      )}

      {/* Tab 4: Store Profile & Bank/UPI */}
      {activeTab === "store" && (
        <SellerStoreSettingsTab
          store={ownStore}
          onSaved={(updated) => {
            setSellerStores((prev) => {
              const exists = prev.some((s) => s.seller_id === updated.seller_id);
              return exists
                ? prev.map((s) =>
                    s.seller_id === updated.seller_id ? updated : s
                  )
                : [...prev, updated];
            });
          }}
        />
      )}

      {/* Tab 5: Shopkeeper Onboarding Applications (Admin Only) */}
      {activeTab === "applications" && isAdmin && (
        <AdminApplicationsTab
          applications={applications}
          onUpdated={fetchDashboardData}
        />
      )}

      {/* Tab 6: Coupons (Admin Only) */}
      {activeTab === "coupons" && isAdmin && (
        <AdminCouponsTab coupons={coupons} onCouponsChanged={setCoupons} />
      )}

      {/* Tab 7: Banners (Admin Only) */}
      {activeTab === "banners" && isAdmin && (
        <AdminBannersTab
          banners={banners}
          onBannersChanged={(next) => {
            setBanners(next);
            triggerStorefrontRevalidate();
          }}
        />
      )}

      {/* Tab 8: Email Logs & Engagement (Admin Only) */}
      {activeTab === "emails" && isAdmin && (
        <AdminEmailsTab logs={emailLogs} onRefresh={fetchDashboardData} />
      )}

      {/* Tab 9: Users (Admin Only) */}
      {activeTab === "users" && isAdmin && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[240px] max-w-md">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search users by name, email, or role..."
                className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs pl-9 pr-3 py-2 text-sm outline-none bg-white"
              />
            </div>
            <p className="text-xs text-[#535766]">
              Switch any registered user between Customer, Shopkeeper (Seller),
              or Super Admin.
            </p>
          </div>

          <div className="overflow-x-auto border border-gray-200 rounded-sm bg-white">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#FAFBFC] border-b border-gray-200 text-[11px] font-extrabold uppercase tracking-wider text-[#535766]">
                  <th className="py-3.5 px-4">User</th>
                  <th className="py-3.5 px-4">Email</th>
                  <th className="py-3.5 px-4">Current Role</th>
                  <th className="py-3.5 px-4 text-right">Assign Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-gray-50/70">
                    <td className="py-3.5 px-4 font-bold text-[#282C3F]">
                      {u.full_name || "Unnamed User"}
                      {u.id === user.id && (
                        <span className="ml-2 text-[10px] bg-gray-100 text-[#535766] px-1.5 py-0.5 rounded-xs uppercase">
                          You
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#535766]">
                      {u.email}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2.5 py-1 rounded-xs text-[11px] font-extrabold uppercase ${
                          u.role === "admin"
                            ? "bg-pink-50 text-[#FF3F6C]"
                            : u.role === "seller"
                            ? "bg-emerald-50 text-[#03A685]"
                            : "bg-gray-100 text-[#535766]"
                        }`}
                      >
                        {u.role === "seller" ? "Shopkeeper (Seller)" : u.role}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <select
                        disabled={u.id === user.id || updatingRoleId === u.id}
                        value={u.role}
                        onChange={(e) =>
                          handleRoleChange(u, e.target.value as UserRole)
                        }
                        className="border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-2.5 py-1.5 text-xs font-bold text-[#282C3F] bg-white outline-none disabled:opacity-50 cursor-pointer"
                      >
                        <option value="customer">Customer</option>
                        <option value="seller">Shopkeeper (Seller)</option>
                        <option value="admin">Super Admin</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {modalOpen && (
        <ProductFormModal
          product={editingProduct}
          onClose={() => setModalOpen(false)}
          onSaved={(saved, isEdit) => {
            if (isEdit) {
              setProducts((prev) =>
                prev.map((p) => (p.id === saved.id ? saved : p))
              );
            } else {
              setProducts((prev) => [saved, ...prev]);
            }
            triggerStorefrontRevalidate(saved.slug);
            setModalOpen(false);
          }}
        />
      )}
    </div>
  );
}