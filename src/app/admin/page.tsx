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
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useStore } from "@/context/StoreContext";
import { Order, Product, UserProfile, UserRole } from "@/types";
import { formatINR } from "@/lib/utils";
import ProductFormModal from "@/components/admin/ProductFormModal";
import AdminOrdersTab from "@/components/admin/AdminOrdersTab";

export default function AdminDashboardPage() {
  const supabase = useMemo(() => createClient(), []);
  const { user, profile, authLoading, showToast } = useStore();

  const [activeTab, setActiveTab] = useState<"products" | "orders" | "users">(
    "products"
  );
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  const [productSearch, setProductSearch] = useState("");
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

    // Sellers only load their own products; Admins load the entire catalog
    let productQuery = supabase
      .from("products")
      .select("*")
      .order("created_at", { ascending: false });

    if (isSeller) {
      productQuery = productQuery.eq("seller_id", user.id);
    }

    const promises: [
      PromiseLike<{ data: unknown }>,
      PromiseLike<{ data: unknown }>,
      PromiseLike<{ data: unknown }> | null
    ] = [
      productQuery,
      supabase
        .from("orders")
        .select("*, order_items(*)")
        .order("created_at", { ascending: false }),
      isAdmin
        ? supabase
            .from("profiles")
            .select("*")
            .order("created_at", { ascending: false })
        : null,
    ];

    const [prodRes, ordRes, usersRes] = await Promise.all([
      promises[0],
      promises[1],
      promises[2] ?? Promise.resolve({ data: [] }),
    ]);

    setProducts((prodRes.data as Product[]) || []);
    setOrders((ordRes.data as Order[]) || []);
    setAllUsers((usersRes.data as UserProfile[]) || []);
    setLoadingData(false);
  }, [supabase, user, isAdmin, isSeller]);

  useEffect(() => {
    if (!authLoading && hasDashboardAccess) {
      fetchDashboardData();
    } else if (!authLoading) {
      setLoadingData(false);
    }
  }, [authLoading, hasDashboardAccess, fetchDashboardData]);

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
  };

  const handleRoleChange = async (targetUser: UserProfile, newRole: UserRole) => {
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

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) =>
      `${p.brand} ${p.title} ${p.category} ${p.sub_category}`
        .toLowerCase()
        .includes(q)
    );
  }, [products, productSearch]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return allUsers;
    return allUsers.filter((u) =>
      `${u.full_name} ${u.email} ${u.role}`.toLowerCase().includes(q)
    );
  }, [allUsers, userSearch]);

  // For sellers, sum only their own sold items; for admin, sum full order totals
  const totalRevenue = useMemo(() => {
    return orders
      .filter((o) => o.status !== "Cancelled")
      .reduce((sum, o) => {
        if (isSeller) {
          const sellerItemsTotal = (o.order_items || []).reduce(
            (s, item) => s + item.price_at_purchase * item.quantity,
            0
          );
          return sum + sellerItemsTotal;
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
          Signed in as <strong>{user.email}</strong> (Customer account). Ask the
          store owner to grant you <strong>Shopkeeper (Seller)</strong> access.
        </p>
        <Link
          href="/"
          className="inline-block mt-6 px-6 py-2.5 border border-gray-300 text-xs font-extrabold uppercase tracking-wider text-[#282C3F] rounded-xs"
        >
          Back to Storefront
        </Link>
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
              {isAdmin ? "Super Admin Dashboard" : "Shopkeeper Seller Panel"}
            </h1>
            <p className="text-xs text-[#535766]">
              {isAdmin
                ? "Manage all shopkeepers, full store catalog & customer orders"
                : "Add and manage your own clothing inventory & incoming orders"}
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
            <span>{isSeller ? "Your Listings" : "Catalog Size"}</span>
            <Package className="w-4 h-4 text-[#526CD0]" />
          </div>
          <p className="text-2xl font-extrabold text-[#282C3F] mt-2">
            {products.length}
          </p>
          <p className="text-[11px] text-[#7E818C] mt-0.5">Active products</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-6 border-b border-gray-200 mb-6">
        <button
          type="button"
          onClick={() => setActiveTab("products")}
          className={`pb-3 text-sm font-extrabold uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${
            activeTab === "products"
              ? "border-[#FF3F6C] text-[#FF3F6C]"
              : "border-transparent text-[#535766] hover:text-[#282C3F]"
          }`}
        >
          {isSeller ? "My Products" : "All Products"} ({products.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("orders")}
          className={`pb-3 text-sm font-extrabold uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${
            activeTab === "orders"
              ? "border-[#FF3F6C] text-[#FF3F6C]"
              : "border-transparent text-[#535766] hover:text-[#282C3F]"
          }`}
        >
          {isSeller ? "My Orders" : "Customer Orders"} ({orders.length})
        </button>

        {isAdmin && (
          <button
            type="button"
            onClick={() => setActiveTab("users")}
            className={`pb-3 text-sm font-extrabold uppercase tracking-wider border-b-2 transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
              activeTab === "users"
                ? "border-[#FF3F6C] text-[#FF3F6C]"
                : "border-transparent text-[#535766] hover:text-[#282C3F]"
            }`}
          >
            <Users className="w-4 h-4" /> Shopkeepers &amp; Users (
            {allUsers.length})
          </button>
        )}
      </div>

      {/* Tab 1: Products */}
      {activeTab === "products" && (
        <div className="space-y-4">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={productSearch}
              onChange={(e) => setProductSearch(e.target.value)}
              placeholder="Search products by brand, title, or category..."
              className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs pl-9 pr-3 py-2 text-sm outline-none bg-white"
            />
          </div>

          {filteredProducts.length === 0 ? (
            <div className="py-16 text-center border border-dashed border-gray-300 rounded-sm bg-white">
              <Package className="w-10 h-10 text-gray-300 mx-auto mb-3" />
              <p className="text-sm font-bold text-[#282C3F]">
                No products listed yet
              </p>
              <p className="text-xs text-[#535766] mt-1">
                Click &ldquo;Add New Product&rdquo; above to publish your first
                item.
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
                            className={`font-extrabold block ${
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
                          <span className="text-[10px] text-[#7E818C]">
                            {Object.entries(p.sizes || {})
                              .map(([sz, q]) => `${sz}:${q}`)
                              .join(" · ")}
                          </span>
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

      {/* Tab 3: Super Admin Shopkeeper & User Role Manager */}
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
              Tip: Ask a new shopkeeper to Sign Up on your store, then switch
              their role to <strong>Shopkeeper (Seller)</strong> here.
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
            setModalOpen(false);
          }}
        />
      )}
    </div>
  );
}