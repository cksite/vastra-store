"use client";

import React, { useEffect, useState, useMemo, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import {
  Package,
  CheckCircle2,
  Truck,
  Box,
  Home,
  XCircle,
  ShoppingBag,
  Sparkles,
  Loader2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useStore } from "@/context/StoreContext";
import { Order, OrderStatus } from "@/types";
import { formatINR } from "@/lib/utils";

const STATUS_STEPS: { label: OrderStatus; icon: React.ElementType }[] = [
  { label: "Order Placed", icon: CheckCircle2 },
  { label: "Packed", icon: Box },
  { label: "Shipped", icon: Package },
  { label: "Out for Delivery", icon: Truck },
  { label: "Delivered", icon: Home },
];

function OrdersContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const newlyPlacedOrder = searchParams.get("placed");
  const supabase = useMemo(() => createClient(), []);
  const { user, authLoading, showToast } = useStore();

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/auth?redirect=/orders");
    }
  }, [authLoading, user, router]);

  useEffect(() => {
    const fetchOrders = async () => {
      if (!user) return;
      setLoading(true);
      const { data } = await supabase
        .from("orders")
        .select("*, order_items(*)")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      setOrders((data as Order[]) || []);
      setLoading(false);
    };

    fetchOrders();
  }, [user, supabase]);

  const handleCancelOrder = async (order: Order) => {
    const confirmed = window.confirm(
      `Cancel order ${order.order_number}? This action cannot be undone.`
    );
    if (!confirmed) return;

    setCancellingId(order.id);
    const { error } = await supabase.rpc("cancel_my_order", {
      p_order_id: order.id,
    });
    setCancellingId(null);

    if (error) {
      showToast(error.message || "Could not cancel this order.", "error");
      return;
    }

    setOrders((prev) =>
      prev.map((o) =>
        o.id === order.id ? { ...o, status: "Cancelled" } : o
      )
    );
    showToast(`Order ${order.order_number} cancelled.`, "info");
  };

  if (authLoading || loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center text-sm text-gray-500">
        Loading your orders...
      </div>
    );
  }

  return (
    <div className="max-w-[1100px] mx-auto px-4 lg:px-8 py-8">
      {newlyPlacedOrder && (
        <div className="mb-8 p-5 bg-[#F4FFF9] border border-[#14958F] rounded-sm flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Sparkles className="w-6 h-6 text-[#14958F] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-extrabold text-[#282C3F]">
                Order Confirmed! ({newlyPlacedOrder})
              </h2>
              <p className="text-xs sm:text-sm text-[#535766] mt-0.5">
                Thank you for shopping with us. You can track live status
                updates below.
              </p>
            </div>
          </div>
          <Link
            href="/products"
            className="px-5 py-2 bg-[#FF3F6C] text-white text-xs font-extrabold uppercase tracking-wider rounded-xs"
          >
            Continue Shopping
          </Link>
        </div>
      )}

      <div className="flex items-baseline justify-between mb-6 pb-4 border-b border-gray-200">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#282C3F]">
            My Orders
          </h1>
          <p className="text-xs sm:text-sm text-[#535766] mt-0.5">
            Track deliveries and view past purchases
          </p>
        </div>
        <span className="text-xs font-bold text-[#7E818C]">
          {orders.length} {orders.length === 1 ? "Order" : "Orders"}
        </span>
      </div>

      {orders.length === 0 ? (
        <div className="py-20 text-center border border-dashed border-gray-300 rounded-sm max-w-lg mx-auto">
          <ShoppingBag className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <h2 className="text-lg font-extrabold text-[#282C3F]">
            No Orders Yet
          </h2>
          <p className="text-sm text-[#535766] mt-1">
            When you place an order, it will appear right here with live status
            tracking.
          </p>
          <Link
            href="/products"
            className="inline-block mt-6 px-7 py-3 bg-[#FF3F6C] hover:bg-[#e6325d] text-white text-xs font-extrabold uppercase tracking-wider rounded-xs"
          >
            Start Shopping
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {orders.map((order) => {
            const isCancelled = order.status === "Cancelled";
            const canCancel =
              order.status === "Order Placed" || order.status === "Packed";
            const currentStepIdx = STATUS_STEPS.findIndex(
              (s) => s.label === order.status
            );

            return (
              <div
                key={order.id}
                className="border border-gray-200 rounded-sm overflow-hidden bg-white shadow-xs"
              >
                {/* Order Header */}
                <div className="bg-[#FAFBFC] px-5 py-4 border-b border-gray-200 flex flex-wrap items-center justify-between gap-4 text-xs">
                  <div className="flex flex-wrap items-center gap-5">
                    <div>
                      <span className="text-[#7E818C] uppercase block text-[10px] font-bold">
                        Order ID
                      </span>
                      <span className="font-extrabold text-[#282C3F] text-sm">
                        {order.order_number}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#7E818C] uppercase block text-[10px] font-bold">
                        Placed On
                      </span>
                      <span className="font-bold text-[#282C3F]">
                        {new Date(order.created_at).toLocaleDateString(
                          "en-IN",
                          {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          }
                        )}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#7E818C] uppercase block text-[10px] font-bold">
                        Payment
                      </span>
                      <span className="font-bold text-[#282C3F]">
                        {order.payment_method} •{" "}
                        <span
                          className={
                            order.payment_status === "Paid"
                              ? "text-[#03A685]"
                              : "text-[#FF905A]"
                          }
                        >
                          {order.payment_status}
                        </span>
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <span className="text-[#7E818C] uppercase block text-[10px] font-bold">
                        Total Amount
                      </span>
                      <span className="text-base font-extrabold text-[#282C3F]">
                        {formatINR(order.total_amount)}
                      </span>
                    </div>

                    {canCancel && (
                      <button
                        type="button"
                        disabled={cancellingId === order.id}
                        onClick={() => handleCancelOrder(order)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-red-300 text-red-600 hover:bg-red-50 text-xs font-extrabold uppercase tracking-wider rounded-xs transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        {cancellingId === order.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5" />
                        )}
                        Cancel Order
                      </button>
                    )}
                  </div>
                </div>

                {/* Visual 5-Step Status Tracker */}
                <div className="px-5 py-6 border-b border-gray-100">
                  {isCancelled ? (
                    <div className="flex items-center gap-2 text-sm font-bold text-red-600 bg-red-50 px-4 py-3 rounded-xs">
                      <XCircle className="w-5 h-5" /> This order has been
                      cancelled.
                    </div>
                  ) : (
                    <div className="relative">
                      <div className="hidden sm:block absolute top-4 left-6 right-6 h-1 bg-gray-200 z-0">
                        <div
                          className="h-full bg-[#14958F] transition-all duration-500"
                          style={{
                            width: `${
                              Math.max(0, currentStepIdx) *
                              (100 / (STATUS_STEPS.length - 1))
                            }%`,
                          }}
                        />
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 relative z-10">
                        {STATUS_STEPS.map((step, idx) => {
                          const Icon = step.icon;
                          const completed = idx <= currentStepIdx;
                          const active = idx === currentStepIdx;

                          return (
                            <div
                              key={step.label}
                              className="flex sm:flex-col items-center gap-2.5 sm:text-center"
                            >
                              <div
                                className={`w-9 h-9 rounded-full flex items-center justify-center border-2 shrink-0 transition-colors ${
                                  completed
                                    ? "bg-[#14958F] border-[#14958F] text-white"
                                    : "bg-white border-gray-300 text-gray-400"
                                } ${
                                  active
                                    ? "ring-4 ring-[#14958F]/20 scale-105"
                                    : ""
                                }`}
                              >
                                <Icon className="w-4 h-4" />
                              </div>
                              <span
                                className={`text-xs ${
                                  completed
                                    ? "font-extrabold text-[#282C3F]"
                                    : "font-medium text-[#7E818C]"
                                }`}
                              >
                                {step.label}
                              </span>
                            </div>
                          );
                        })}
                      </div>

                      {!canCancel && order.status !== "Delivered" && (
                        <p className="text-[11px] text-[#7E818C] mt-4">
                          Cancellation is unavailable once an order has been
                          shipped.
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Ordered Items & Shipping Address */}
                <div className="p-5 grid grid-cols-1 md:grid-cols-12 gap-6">
                  <div className="md:col-span-8 space-y-3">
                    {order.order_items?.map((item) => (
                      <div key={item.id} className="flex items-center gap-4">
                        <div className="relative w-16 h-20 rounded-xs overflow-hidden bg-[#F5F5F6] shrink-0">
                          <Image
                            src={item.product_image}
                            alt={item.product_title}
                            fill
                            sizes="64px"
                            className="object-cover"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-extrabold text-[#282C3F]">
                            {item.product_brand}
                          </p>
                          <p className="text-xs text-[#535766] truncate">
                            {item.product_title}
                          </p>
                          <p className="text-xs text-[#7E818C] mt-1">
                            Size: <strong>{item.size}</strong> &nbsp;|&nbsp;
                            Qty: <strong>{item.quantity}</strong>
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-sm font-extrabold text-[#282C3F]">
                            {formatINR(item.price_at_purchase * item.quantity)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="md:col-span-4 md:border-l md:border-gray-200 md:pl-5 text-xs text-[#535766] space-y-1">
                    <p className="font-extrabold uppercase text-[#282C3F] mb-1.5">
                      Delivering To
                    </p>
                    <p className="font-bold text-[#282C3F]">
                      {order.shipping_address.full_name}
                    </p>
                    <p>{order.shipping_address.address_line}</p>
                    {order.shipping_address.locality && (
                      <p>{order.shipping_address.locality}</p>
                    )}
                    <p>
                      {order.shipping_address.city},{" "}
                      {order.shipping_address.state} -{" "}
                      {order.shipping_address.pincode}
                    </p>
                    <p className="pt-1 font-semibold text-[#282C3F]">
                      Mobile: +91 {order.shipping_address.phone}
                    </p>
                    {order.coupon_code && (
                      <p className="pt-2 text-[#03A685] font-bold">
                        Coupon Applied: {order.coupon_code} (-
                        {formatINR(order.discount_amount)})
                      </p>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function OrdersPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-4xl mx-auto px-4 py-20 text-center text-sm text-gray-500">
          Loading orders...
        </div>
      }
    >
      <OrdersContent />
    </Suspense>
  );
}