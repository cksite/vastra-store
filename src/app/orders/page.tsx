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
  FileText,
  ExternalLink,
  RotateCcw,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useStore } from "@/context/StoreContext";
import { Order, OrderStatus, ReturnStatus } from "@/types";
import { formatINR } from "@/lib/utils";
import { getTrackingUrl, openInvoiceWindow } from "@/lib/documents";
import { triggerEmailNotification } from "@/lib/notifyClient";

const STATUS_STEPS: { label: OrderStatus; icon: React.ElementType }[] = [
  { label: "Order Placed", icon: CheckCircle2 },
  { label: "Packed", icon: Box },
  { label: "Shipped", icon: Package },
  { label: "Out for Delivery", icon: Truck },
  { label: "Delivered", icon: Home },
];

const RETURN_REASONS = [
  "Size does not fit (Too tight / Too loose)",
  "Product is defective or damaged",
  "Received wrong item or wrong size",
  "Fabric quality / colour not as expected",
  "No longer needed",
];

const RETURN_BADGE_STYLES: Record<Exclude<ReturnStatus, "None">, string> = {
  Requested: "bg-amber-50 text-amber-800 border-amber-200",
  Approved: "bg-blue-50 text-blue-800 border-blue-200",
  Rejected: "bg-red-50 text-red-700 border-red-200",
  Refunded: "bg-emerald-50 text-emerald-800 border-emerald-200",
};

function isWithin14Days(dateStr?: string | null): boolean {
  if (!dateStr) return true;
  const diffMs = Date.now() - new Date(dateStr).getTime();
  return diffMs <= 14 * 24 * 60 * 60 * 1000;
}

function OrdersContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const newlyPlacedRaw = searchParams.get("placed") || "";
  const newlyPlacedList = newlyPlacedRaw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const supabase = useMemo(() => createClient(), []);
  const { user, authLoading, showToast } = useStore();

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const [returnModalOrder, setReturnModalOrder] = useState<Order | null>(null);
  const [returnReason, setReturnReason] = useState(RETURN_REASONS[0]);
  const [returnNote, setReturnNote] = useState("");
  const [submittingReturn, setSubmittingReturn] = useState(false);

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
        .select("*, order_items(*, product:products(slug))")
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
    triggerEmailNotification({
      event: "order_cancelled_by_customer",
      orderId: order.id,
    });
    showToast(`Order ${order.order_number} cancelled.`, "info");
  };

  const handleDownloadInvoice = (order: Order) => {
    const opened = openInvoiceWindow(order);
    if (!opened) {
      showToast("Please allow pop-ups to view and print your invoice.", "error");
    }
  };

  const handleSubmitReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnModalOrder) return;

    setSubmittingReturn(true);
    const { error } = await supabase.rpc("request_order_return", {
      p_order_id: returnModalOrder.id,
      p_reason: returnReason,
      p_note: returnNote.trim(),
    });
    setSubmittingReturn(false);

    if (error) {
      showToast(error.message || "Could not submit return request.", "error");
      return;
    }

    const orderId = returnModalOrder.id;
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
            ...o,
            return_status: "Requested",
            return_reason: returnReason,
            return_note: returnNote.trim(),
            return_requested_at: new Date().toISOString(),
          }
          : o
      )
    );
    triggerEmailNotification({ event: "return_requested", orderId });
    showToast("Return request submitted! Our seller will review it shortly.");
    setReturnModalOrder(null);
    setReturnNote("");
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
      {newlyPlacedList.length > 0 && (
        <div className="mb-8 p-5 bg-[#F4FFF9] border border-[#14958F] rounded-sm flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Sparkles className="w-6 h-6 text-[#14958F] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-extrabold text-[#282C3F]">
                {newlyPlacedList.length > 1
                  ? `${newlyPlacedList.length} Shipments Confirmed!`
                  : `Order Confirmed! (${newlyPlacedList[0]})`}
              </h2>
              <p className="text-xs sm:text-sm text-[#535766] mt-0.5">
                {newlyPlacedList.length > 1
                  ? `Split by shopkeeper for faster dispatch: ${newlyPlacedList.join(", ")}. Track each package independently below.`
                  : "Thank you for shopping with us. A confirmation email has been sent and you can track live updates below."}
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
            Track deliveries, download GST invoices, and manage returns
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs font-bold text-[#7E818C]">
            {orders.length} {orders.length === 1 ? "Order" : "Orders"}
          </span>
          <Link
            href="/account"
            className="px-3 py-1.5 border border-gray-300 hover:border-[#282C3F] text-xs font-extrabold uppercase text-[#282C3F] rounded-xs"
          >
            Account Settings
          </Link>
        </div>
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
            const returnStatus = order.return_status || "None";
            const canRequestReturn =
              order.status === "Delivered" &&
              returnStatus === "None" &&
              isWithin14Days(order.delivered_at || order.updated_at);
            const currentStepIdx = STATUS_STEPS.findIndex(
              (s) => s.label === order.status
            );

            return (
              <div
                key={order.id}
                className="border border-gray-200 rounded-sm overflow-hidden bg-white shadow-xs"
              >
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

                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="text-right mr-2">
                      <span className="text-[#7E818C] uppercase block text-[10px] font-bold">
                        Total Amount
                      </span>
                      <span className="text-base font-extrabold text-[#282C3F]">
                        {formatINR(order.total_amount)}
                      </span>
                    </div>

                    {!isCancelled && (
                      <button
                        type="button"
                        onClick={() => handleDownloadInvoice(order)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 border border-gray-300 text-[#282C3F] hover:border-[#282C3F] bg-white text-xs font-extrabold uppercase tracking-wider rounded-xs transition-colors cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" /> Invoice
                      </button>
                    )}

                    {canCancel && (
                      <button
                        type="button"
                        disabled={cancellingId === order.id}
                        onClick={() => handleCancelOrder(order)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 border border-red-300 text-red-600 hover:bg-red-50 text-xs font-extrabold uppercase tracking-wider rounded-xs transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        {cancellingId === order.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5" />
                        )}
                        Cancel
                      </button>
                    )}

                    {canRequestReturn && (
                      <button
                        type="button"
                        onClick={() => {
                          setReturnModalOrder(order);
                          setReturnReason(RETURN_REASONS[0]);
                          setReturnNote("");
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#FF3F6C] text-[#FF3F6C] hover:bg-[#FFF0F4] text-xs font-extrabold uppercase tracking-wider rounded-xs transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Return
                      </button>
                    )}
                  </div>
                </div>

                {!isCancelled && order.tracking_number && (
                  <div className="px-5 py-3 bg-blue-50/70 border-b border-blue-100 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2 text-blue-950">
                      <Truck className="w-4 h-4 text-blue-700 shrink-0" />
                      <span>
                        Shipped via{" "}
                        <strong>{order.courier_name || "Courier Partner"}</strong>{" "}
                        · Tracking ID (AWB):{" "}
                        <code className="bg-white px-1.5 py-0.5 rounded-xs border border-blue-200 font-bold">
                          {order.tracking_number}
                        </code>
                      </span>
                    </div>
                    <a
                      href={getTrackingUrl(
                        order.courier_name,
                        order.tracking_number
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-extrabold uppercase text-blue-700 hover:underline"
                    >
                      Track Package <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                )}

                {returnStatus !== "None" && (
                  <div
                    className={`px-5 py-3 border-b text-xs flex flex-wrap items-center justify-between gap-2 ${RETURN_BADGE_STYLES[returnStatus]
                      }`}
                  >
                    <div>
                      <strong className="uppercase tracking-wide">
                        Return {returnStatus}
                      </strong>
                      {order.return_reason && (
                        <span> — {order.return_reason}</span>
                      )}
                      {order.return_note && (
                        <span className="block text-[11px] opacity-90 mt-0.5">
                          Note: {order.return_note}
                        </span>
                      )}
                    </div>
                    {returnStatus === "Approved" && (
                      <span className="font-bold">
                        Pickup will be arranged shortly
                      </span>
                    )}
                    {returnStatus === "Refunded" && (
                      <span className="font-bold">
                        Refund processed to original payment mode
                      </span>
                    )}
                  </div>
                )}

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
                            width: `${Math.max(0, currentStepIdx) *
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
                                className={`w-9 h-9 rounded-full flex items-center justify-center border-2 shrink-0 transition-colors ${completed
                                    ? "bg-[#14958F] border-[#14958F] text-white"
                                    : "bg-white border-gray-300 text-gray-400"
                                  } ${active
                                    ? "ring-4 ring-[#14958F]/20 scale-105"
                                    : ""
                                  }`}
                              >
                                <Icon className="w-4 h-4" />
                              </div>
                              <span
                                className={`text-xs ${completed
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

                <div className="p-5 grid grid-cols-1 md:grid-cols-12 gap-6">
                  <div className="md:col-span-8 space-y-3">
                    {order.order_items?.map((item) => {
                      const productSlug = Array.isArray(item.product)
                        ? item.product[0]?.slug
                        : item.product?.slug;
                      const productHref = productSlug ? `/products/${productSlug}` : null;

                      return (
                        <div key={item.id} className="flex items-center gap-4">
                          {productHref ? (
                            <Link
                              href={productHref}
                              className="relative w-16 h-20 rounded-xs overflow-hidden bg-[#F5F5F6] shrink-0 block group"
                            >
                              <Image
                                src={item.product_image}
                                alt={item.product_title}
                                fill
                                sizes="64px"
                                className="object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                            </Link>
                          ) : (
                            <div className="relative w-16 h-20 rounded-xs overflow-hidden bg-[#F5F5F6] shrink-0">
                              <Image
                                src={item.product_image}
                                alt={item.product_title}
                                fill
                                sizes="64px"
                                className="object-cover opacity-80"
                              />
                            </div>
                          )}

                          <div className="flex-1 min-w-0">
                            {productHref ? (
                              <Link href={productHref} className="group block">
                                <p className="text-sm font-extrabold text-[#282C3F] group-hover:text-[#FF3F6C] transition-colors">
                                  {item.product_brand}
                                </p>
                                <p className="text-xs text-[#535766] group-hover:text-[#282C3F] truncate transition-colors">
                                  {item.product_title}
                                </p>
                              </Link>
                            ) : (
                              <>
                                <p className="text-sm font-extrabold text-[#282C3F]">
                                  {item.product_brand}
                                </p>
                                <p className="text-xs text-[#535766] truncate">
                                  {item.product_title}
                                </p>
                              </>
                            )}

                            <p className="text-xs text-[#7E818C] mt-1">
                              Size: <strong>{item.size}</strong> &nbsp;|&nbsp; Qty:{" "}
                              <strong>{item.quantity}</strong>
                            </p>
                          </div>

                          <div className="text-right shrink-0">
                            <p className="text-sm font-extrabold text-[#282C3F]">
                              {formatINR(item.price_at_purchase * item.quantity)}
                            </p>
                          </div>
                        </div>
                      );
                    })}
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

      {returnModalOrder && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={() => setReturnModalOrder(null)}
        >
          <div
            className="bg-white rounded-sm shadow-2xl max-w-md w-full p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-gray-200 pb-3 mb-4">
              <div>
                <h2 className="text-base font-extrabold text-[#282C3F]">
                  Request Return — {returnModalOrder.order_number}
                </h2>
                <p className="text-xs text-[#7E818C]">
                  14-Day Easy Return Guarantee
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReturnModalOrder(null)}
                aria-label="Close modal"
                className="cursor-pointer"
              >
                <X className="w-5 h-5 text-[#282C3F]" />
              </button>
            </div>

            <form onSubmit={handleSubmitReturn} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#535766] mb-1.5">
                  Reason for Return *
                </label>
                <select
                  value={returnReason}
                  onChange={(e) => setReturnReason(e.target.value)}
                  className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3 py-2.5 text-sm bg-white outline-none"
                >
                  {RETURN_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#535766] mb-1.5">
                  Additional Details (Optional)
                </label>
                <textarea
                  rows={3}
                  maxLength={400}
                  value={returnNote}
                  onChange={(e) => setReturnNote(e.target.value)}
                  placeholder="Mention size exchange preference, defect details, or UPI ID for COD refund..."
                  className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs p-3 text-sm outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReturnModalOrder(null)}
                  className="px-4 py-2 border border-gray-300 text-xs font-extrabold uppercase text-[#535766] rounded-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingReturn}
                  className="px-5 py-2 bg-[#FF3F6C] hover:bg-[#e6325d] text-white text-xs font-extrabold uppercase tracking-wider rounded-xs disabled:opacity-60 cursor-pointer"
                >
                  {submittingReturn ? "Submitting..." : "Submit Return Request"}
                </button>
              </div>
            </form>
          </div>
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