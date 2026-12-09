"use client";

import React, { useState, useMemo } from "react";
import Image from "next/image";
import {
  Search,
  MapPin,
  Package,
  RefreshCw,
  Printer,
  FileText,
  Truck,
  Save,
  RotateCcw,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Order, OrderStatus, ReturnStatus } from "@/types";
import { formatINR } from "@/lib/utils";
import {
  COURIER_PARTNERS,
  openInvoiceWindow,
  openShippingLabelWindow,
} from "@/lib/documents";
import { triggerEmailNotification } from "@/lib/notifyClient";
import { useStore } from "@/context/StoreContext";

interface AdminOrdersTabProps {
  orders: Order[];
  onOrderUpdated: (updated: Order) => void;
  onRefresh: () => void;
}

const ALL_STATUSES: OrderStatus[] = [
  "Order Placed",
  "Packed",
  "Shipped",
  "Out for Delivery",
  "Delivered",
  "Cancelled",
];

const PAYMENT_STATUSES: ("Pending" | "Paid" | "Failed")[] = [
  "Pending",
  "Paid",
  "Failed",
];

const STATUS_BADGE_COLORS: Record<OrderStatus, string> = {
  "Order Placed": "bg-blue-50 text-blue-700 border-blue-200",
  Packed: "bg-indigo-50 text-indigo-700 border-indigo-200",
  Shipped: "bg-amber-50 text-amber-800 border-amber-200",
  "Out for Delivery": "bg-purple-50 text-purple-700 border-purple-200",
  Delivered: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Cancelled: "bg-red-50 text-red-700 border-red-200",
};

export default function AdminOrdersTab({
  orders,
  onOrderUpdated,
  onRefresh,
}: AdminOrdersTabProps) {
  const supabase = useMemo(() => createClient(), []);
  const { showToast } = useStore();

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const [trackingDrafts, setTrackingDrafts] = useState<
    Record<string, { courier: string; awb: string }>
  >({});

  const getTrackingDraft = (order: Order) => {
    return (
      trackingDrafts[order.id] || {
        courier: order.courier_name || "Delhivery",
        awb: order.tracking_number || "",
      }
    );
  };

  const setTrackingField = (
    order: Order,
    field: "courier" | "awb",
    value: string
  ) => {
    const current = getTrackingDraft(order);
    setTrackingDrafts((prev) => ({
      ...prev,
      [order.id]: { ...current, [field]: value },
    }));
  };

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter === "RETURNS") {
        if (!order.return_status || order.return_status === "None") return false;
      } else if (statusFilter !== "ALL" && order.status !== statusFilter) {
        return false;
      }

      if (q) {
        const text =
          `${order.order_number} ${order.tracking_number || ""} ${order.shipping_address.full_name} ${order.shipping_address.phone} ${order.shipping_address.city} ${order.shipping_address.pincode}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [orders, searchQuery, statusFilter]);

  const pendingReturnsCount = useMemo(
    () => orders.filter((o) => o.return_status === "Requested").length,
    [orders]
  );

  const handleStatusChange = async (order: Order, newStatus: OrderStatus) => {
    setUpdatingId(order.id);
    const autoPaymentStatus =
      newStatus === "Delivered" && order.payment_method === "COD"
        ? "Paid"
        : order.payment_status;

    const { data, error } = await supabase
      .from("orders")
      .update({
        status: newStatus,
        payment_status: autoPaymentStatus,
        updated_at: new Date().toISOString(),
      })
      .eq("id", order.id)
      .select("id");

    setUpdatingId(null);

    if (error || !data || data.length === 0) {
      showToast(
        error?.message || "Permission denied: you cannot modify this order.",
        "error"
      );
      return;
    }

    onOrderUpdated({
      ...order,
      status: newStatus,
      payment_status: autoPaymentStatus,
      delivered_at:
        newStatus === "Delivered"
          ? new Date().toISOString()
          : order.delivered_at,
    });
    triggerEmailNotification({
      event: "order_status_updated",
      orderId: order.id,
    });
    showToast(`Order ${order.order_number} updated to "${newStatus}"`);
  };

  const handlePaymentStatusChange = async (
    order: Order,
    newPaymentStatus: "Pending" | "Paid" | "Failed"
  ) => {
    setUpdatingId(order.id);
    const { data, error } = await supabase
      .from("orders")
      .update({
        payment_status: newPaymentStatus,
        updated_at: new Date().toISOString(),
      })
      .eq("id", order.id)
      .select("id");

    setUpdatingId(null);

    if (error || !data || data.length === 0) {
      showToast(
        error?.message || "Permission denied: you cannot update this payment.",
        "error"
      );
      return;
    }

    onOrderUpdated({ ...order, payment_status: newPaymentStatus });
    showToast(`Payment status set to ${newPaymentStatus}`, "info");
  };

  const handleSaveTracking = async (order: Order) => {
    const draft = getTrackingDraft(order);
    const cleanedAwb = draft.awb.trim();
    if (!cleanedAwb) {
      showToast("Enter a valid AWB / Tracking Number first.", "error");
      return;
    }

    setUpdatingId(order.id);
    const nextStatus: OrderStatus =
      order.status === "Order Placed" || order.status === "Packed"
        ? "Shipped"
        : order.status;

    const { data, error } = await supabase
      .from("orders")
      .update({
        courier_name: draft.courier,
        tracking_number: cleanedAwb,
        status: nextStatus,
        updated_at: new Date().toISOString(),
      })
      .eq("id", order.id)
      .select("id");

    setUpdatingId(null);

    if (error || !data || data.length === 0) {
      showToast(
        error?.message || "Permission denied: you cannot update this shipment.",
        "error"
      );
      return;
    }

    onOrderUpdated({
      ...order,
      courier_name: draft.courier,
      tracking_number: cleanedAwb,
      status: nextStatus,
    });
    triggerEmailNotification({
      event: "order_status_updated",
      orderId: order.id,
    });
    showToast(
      `Saved ${draft.courier} tracking (${cleanedAwb}) & emailed customer!`
    );
  };

  const handleReturnDecision = async (
    order: Order,
    nextReturnStatus: ReturnStatus
  ) => {
    setUpdatingId(order.id);
    const { data, error } = await supabase
      .from("orders")
      .update({
        return_status: nextReturnStatus,
        updated_at: new Date().toISOString(),
      })
      .eq("id", order.id)
      .select("id");

    setUpdatingId(null);

    if (error || !data || data.length === 0) {
      showToast(
        error?.message || "Permission denied: you cannot update this return.",
        "error"
      );
      return;
    }

    onOrderUpdated({ ...order, return_status: nextReturnStatus });
    triggerEmailNotification({
      event: "return_status_updated",
      orderId: order.id,
    });
    showToast(`Return marked as ${nextReturnStatus} & customer notified`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by Order ID, AWB, customer name, city or phone..."
            className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs pl-9 pr-3 py-2 text-sm outline-none bg-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="border border-gray-300 rounded-xs px-3 py-2 text-xs font-bold text-[#282C3F] bg-white outline-none"
          >
            <option value="ALL">All Orders ({orders.length})</option>
            <option value="RETURNS">
              Return Requests (
              {
                orders.filter(
                  (o) => o.return_status && o.return_status !== "None"
                ).length
              }
              )
            </option>
            {ALL_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st} ({orders.filter((o) => o.status === st).length})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-gray-300 hover:border-[#282C3F] rounded-xs text-xs font-bold text-[#282C3F] bg-white cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>
      </div>

      {pendingReturnsCount > 0 && statusFilter !== "RETURNS" && (
        <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xs flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
          <span className="font-bold flex items-center gap-2">
            <RotateCcw className="w-4 h-4" /> You have {pendingReturnsCount}{" "}
            pending customer return{" "}
            {pendingReturnsCount === 1 ? "request" : "requests"} awaiting review.
          </span>
          <button
            type="button"
            onClick={() => setStatusFilter("RETURNS")}
            className="font-extrabold uppercase underline text-[#FF3F6C] cursor-pointer"
          >
            View Returns
          </button>
        </div>
      )}

      {filteredOrders.length === 0 ? (
        <div className="py-16 text-center border border-dashed border-gray-300 rounded-sm bg-white">
          <Package className="w-10 h-10 text-gray-300 mx-auto mb-3" />
          <p className="text-sm font-bold text-[#282C3F]">No orders found</p>
          <p className="text-xs text-[#535766] mt-1">
            Orders placed by customers for your products will appear here
            instantly.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => {
            const draft = getTrackingDraft(order);
            const returnStatus = order.return_status || "None";

            return (
              <div
                key={order.id}
                className="border border-gray-200 rounded-sm bg-white overflow-hidden shadow-xs"
              >
                <div className="bg-[#FAFBFC] px-5 py-3.5 border-b border-gray-200 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-4 text-xs">
                    <div>
                      <span className="font-extrabold text-sm text-[#282C3F]">
                        {order.order_number}
                      </span>
                      <p className="text-[11px] text-[#7E818C]">
                        {new Date(order.created_at).toLocaleString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    </div>

                    <span
                      className={`px-2.5 py-1 rounded-xs border text-[11px] font-extrabold uppercase ${
                        STATUS_BADGE_COLORS[order.status]
                      }`}
                    >
                      {order.status}
                    </span>

                    <span className="font-extrabold text-sm text-[#282C3F]">
                      {formatINR(order.total_amount)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openShippingLabelWindow(order)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-gray-300 hover:border-[#282C3F] bg-white rounded-xs text-xs font-bold text-[#282C3F] cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" /> Label
                    </button>

                    <button
                      type="button"
                      onClick={() => openInvoiceWindow(order)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-gray-300 hover:border-[#282C3F] bg-white rounded-xs text-xs font-bold text-[#282C3F] cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" /> Invoice
                    </button>

                    <select
                      disabled={updatingId === order.id}
                      aria-label="Order Status"
                      value={order.status}
                      onChange={(e) =>
                        handleStatusChange(order, e.target.value as OrderStatus)
                      }
                      className="border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-2.5 py-1.5 text-xs font-extrabold text-[#282C3F] bg-white outline-none cursor-pointer disabled:opacity-50"
                    >
                      {ALL_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          Status: {st}
                        </option>
                      ))}
                    </select>

                    <select
                      disabled={updatingId === order.id}
                      aria-label="Payment Status"
                      value={order.payment_status}
                      onChange={(e) =>
                        handlePaymentStatusChange(
                          order,
                          e.target.value as "Pending" | "Paid" | "Failed"
                        )
                      }
                      className="border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-2.5 py-1.5 text-xs font-extrabold text-[#282C3F] bg-white outline-none cursor-pointer disabled:opacity-50"
                    >
                      {PAYMENT_STATUSES.map((ps) => (
                        <option key={ps} value={ps}>
                          {order.payment_method}: {ps}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {order.status !== "Cancelled" && (
                  <div className="px-5 py-3 bg-gray-50/70 border-b border-gray-200 flex flex-wrap items-center gap-2.5 text-xs">
                    <span className="font-extrabold uppercase text-[#535766] inline-flex items-center gap-1.5">
                      <Truck className="w-4 h-4 text-[#14958F]" /> Dispatch
                      Tracking:
                    </span>
                    <select
                      value={draft.courier}
                      onChange={(e) =>
                        setTrackingField(order, "courier", e.target.value)
                      }
                      className="border border-gray-300 rounded-xs px-2.5 py-1.5 text-xs font-bold text-[#282C3F] bg-white outline-none"
                    >
                      {COURIER_PARTNERS.map((cp) => (
                        <option key={cp} value={cp}>
                          {cp}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={draft.awb}
                      onChange={(e) =>
                        setTrackingField(order, "awb", e.target.value)
                      }
                      placeholder="Enter AWB / Tracking Number..."
                      className="flex-1 min-w-[180px] max-w-xs border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3 py-1.5 text-xs bg-white outline-none"
                    />
                    <button
                      type="button"
                      disabled={updatingId === order.id}
                      onClick={() => handleSaveTracking(order)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#282C3F] hover:bg-[#FF3F6C] text-white text-xs font-extrabold uppercase rounded-xs transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" /> Save &amp; Ship
                    </button>
                  </div>
                )}

                {returnStatus !== "None" && (
                  <div className="px-5 py-3 bg-amber-50 border-b border-amber-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="text-amber-950">
                      <span className="font-extrabold uppercase">
                        Return {returnStatus}:
                      </span>{" "}
                      {order.return_reason}
                      {order.return_note && (
                        <p className="text-[11px] text-amber-800 mt-0.5">
                          Customer note: &ldquo;{order.return_note}&rdquo;
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {returnStatus === "Requested" && (
                        <>
                          <button
                            type="button"
                            disabled={updatingId === order.id}
                            onClick={() =>
                              handleReturnDecision(order, "Approved")
                            }
                            className="px-3 py-1.5 bg-[#14958F] hover:bg-[#117e79] text-white font-extrabold uppercase rounded-xs cursor-pointer"
                          >
                            Approve Return
                          </button>
                          <button
                            type="button"
                            disabled={updatingId === order.id}
                            onClick={() =>
                              handleReturnDecision(order, "Rejected")
                            }
                            className="px-3 py-1.5 border border-red-400 text-red-700 hover:bg-red-50 font-extrabold uppercase rounded-xs cursor-pointer"
                          >
                            Reject
                          </button>
                        </>
                      )}
                      {returnStatus === "Approved" && (
                        <button
                          type="button"
                          disabled={updatingId === order.id}
                          onClick={() =>
                            handleReturnDecision(order, "Refunded")
                          }
                          className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold uppercase rounded-xs cursor-pointer"
                        >
                          Mark Refunded
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-8 space-y-2.5">
                    {order.order_items?.map((item) => (
                      <div key={item.id} className="flex items-center gap-3">
                        <div className="relative w-12 h-16 rounded-xs overflow-hidden bg-gray-100 shrink-0">
                          <Image
                            src={item.product_image}
                            alt={item.product_title}
                            fill
                            sizes="48px"
                            className="object-cover"
                          />
                        </div>
                        <div className="flex-1 min-w-0 text-xs">
                          <p className="font-bold text-[#282C3F]">
                            {item.product_brand} — {item.product_title}
                          </p>
                          <p className="text-[#7E818C] mt-0.5">
                            Size: <strong>{item.size}</strong> ×{" "}
                            <strong>{item.quantity}</strong> @{" "}
                            {formatINR(item.price_at_purchase)}
                          </p>
                        </div>
                        <span className="text-xs font-extrabold text-[#282C3F] shrink-0">
                          {formatINR(item.price_at_purchase * item.quantity)}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="lg:col-span-4 lg:border-l lg:border-gray-200 lg:pl-4 text-xs text-[#535766] space-y-1">
                    <p className="font-extrabold uppercase text-[#282C3F] flex items-center gap-1 mb-1">
                      <MapPin className="w-3.5 h-3.5 text-[#FF3F6C]" /> Customer
                      Address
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
                    <p className="font-semibold text-[#282C3F] pt-1">
                      Mobile: +91 {order.shipping_address.phone}
                    </p>
                    {order.coupon_code && (
                      <p className="text-[#03A685] font-bold pt-1">
                        Coupon: {order.coupon_code} (-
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