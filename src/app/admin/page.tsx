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
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useStore } from "@/context/StoreContext";
import { Order, Product } from "@/types";
import { formatINR } from "@/lib/utils";
import ProductFormModal from "@/components/admin/ProductFormModal";
import AdminOrdersTab from "@/components/admin/AdminOrdersTab";

export default function AdminDashboardPage() {
  const supabase = useMemo(() => createClient(), []);
  const { user, profile, authLoading, showToast } = useStore();

  const [activeTab, setActiveTab] = useState<"products" | "orders">("products");
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  const [productSearch, setProductSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const isAdmin = Boolean(user && profile?.role === "admin");

  const fetchDashboardData = useCallback(async () => {
    setLoadingData(true);
    const [{ data: prodData }, { data: ordData }] = await Promise.all([
      supabase
        .from("products")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("orders")
        .select("*, order_items(*)")
        .order("created_at", { ascending: false }),
    ]);

    setProducts((prodData as Product[]) || []);
    setOrders((ordData as Order[]) || []);
    setLoadingData(false);
  }, [supabase]);

  useEffect(() => {
    if (!authLoading && isAdmin) {
      fetchDashboardData();
    } else if (!authLoading) {
      setLoadingData(false);
    }
  }, [authLoading, isAdmin, fetchDashboardData]);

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

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) =>
      `${p.brand} ${p.title} ${p.category} ${p.sub_category}`
        .toLowerCase()
        .includes(q)
    );
  }, [products, productSearch]);

  // Dashboard KPI metrics
  const totalRevenue = useMemo(
    () =>
      orders
        .filter((o) => o.status !== "Cancelled")
        .reduce((sum, o) => sum + o.total_amount, 0),
    [orders]
  );

  const activeOrdersCount = useMemo(
    () =>
      orders.filter(
        (o) => o.status !== "Delivered" && o.status !== "Cancelled"
      ).length,
    [orders]
  );

  // Loading state
  if (authLoading || (isAdmin && loadingData)) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-24 text-center text-sm text-gray-500">
        Loading Admin Dashboard...
      </div>
    );
  }

  // Protected Route Guard
  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-24 text-center">
        <ShieldAlert className="w-12 h-12 text-[#FF3F6C] mx-auto mb-4" />
        <h1 className="text-xl font-extrabold text-[#282C3F]">
          Admin Login Required
        </h1>
        <p className="text-sm text-[#535766] mt-2">
          Please sign in with your administrator account to access this panel.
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

  if (!isAdmin) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center">
        <ShieldAlert className="w-12 h-12 text-amber-500 mx-auto mb-4" />
        <h1 className="text-xl font-extrabold text-[#282C3F]">
          Admin Access Restricted
        </h1>
        <p className="text-sm text-[#535766] mt-2">
          Signed in as <strong>{user.email}</strong>, which currently has{" "}
          <strong>customer</strong> access.
        </p>
        <div className="mt-5 p-4 bg-[#FAFBFC] border border-gray-200 rounded-sm text-left text-xs text-[#535766]">
          <p className="font-bold text-[#282C3F] mb-1.5">
            Are you the store owner? Run this in Supabase SQL Editor:
          </p>
          <code className="block bg-[#282C3F] text-white p-2.5 rounded-xs overflow-x-auto">
            UPDATE public.profiles SET role = &apos;admin&apos; WHERE email =
            &apos;{user.email}&apos;;
          </code>
          <p className="mt-2">Then refresh this page.</p>
        </div>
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
            <LayoutDashboard className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#282C3F]">
              Admin Dashboard
            </h1>
            <p className="text-xs text-[#535766]">
              Manage inventory, product photos &amp; live customer order
              tracking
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

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div className="p-5 bg-white border border-gray-200 rounded-sm">
          <div className="flex items-center justify-between text-[#7E818C] text-xs font-bold uppercase">
            <span>Total Revenue</span>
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
            <span>Total Orders</span>
            <ShoppingBag className="w-4 h-4 text-[#FF3F6C]" />
          </div>
          <p className="text-2xl font-extrabold text-[#282C3F] mt-2">
            {orders.length}
          </p>
          <p className="text-[11px] text-[#7E818C] mt-0.5">All-time orders</p>
        </div>

        <div className="p-5 bg-white border border-gray-200 rounded-sm">
          <div className="flex items-center justify-between text-[#7E818C] text-xs font-bold uppercase">
            <span>In-Progress Orders</span>
            <Clock className="w-4 h-4 text-[#FF905A]" />
          </div>
          <p className="text-2xl font-extrabold text-[#282C3F] mt-2">
            {activeOrdersCount}
          </p>
          <p className="text-[11px] text-[#7E818C] mt-0.5">
            Awaiting delivery
          </p>
        </div>

        <div className="p-5 bg-white border border-gray-200 rounded-sm">
          <div className="flex items-center justify-between text-[#7E818C] text-xs font-bold uppercase">
            <span>Catalog Size</span>
            <Package className="w-4 h-4 text-[#526CD0]" />
          </div>
          <p className="text-2xl font-extrabold text-[#282C3F] mt-2">
            {products.length}
          </p>
          <p className="text-[11px] text-[#7E818C] mt-0.5">Active products</p>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="flex items-center gap-6 border-b border-gray-200 mb-6">
        <button
          type="button"
          onClick={() => setActiveTab("products")}
          className={`pb-3 text-sm font-extrabold uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${
            activeTab === "products"
              ? "border-[#FF3F6C] text-[#FF3F6C]"
              : "border-transparent text-[#535766] hover:text-[#282C3F]"
          }`}
        >
          Products ({products.length})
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
          Customer Orders ({orders.length})
        </button>
      </div>

      {/* Tab 1: Products Inventory Table */}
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

          <div className="overflow-x-auto border border-gray-200 rounded-sm bg-white">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#FAFBFC] border-b border-gray-200 text-[11px] font-extrabold uppercase tracking-wider text-[#535766]">
                  <th className="py-3.5 px-4">Product</th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4">Price / MRP</th>
                  <th className="py-3.5 px-4">Total Stock</th>
                  <th className="py-3.5 px-4">Tags</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {filteredProducts.map((p) => {
                  const totalStock = Object.values(p.sizes || {}).reduce(
                    (sum, qty) => sum + qty,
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
                          className={`font-bold ${
                            totalStock === 0
                              ? "text-red-600"
                              : totalStock < 15
                              ? "text-amber-600"
                              : "text-[#03A685]"
                          }`}
                        >
                          {totalStock} units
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
        </div>
      )}

      {/* Tab 2: Live Customer Order Management */}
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

      {/* Add / Edit Product Modal */}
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