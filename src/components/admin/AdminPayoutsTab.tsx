"use client";

import React, { useState, useMemo } from "react";
import {
  Wallet,
  IndianRupee,
  CheckCircle2,
  Clock,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Order, SellerStore, UserProfile } from "@/types";
import { formatINR } from "@/lib/utils";
import { useStore } from "@/context/StoreContext";

interface AdminPayoutsTabProps {
  orders: Order[];
  isAdmin: boolean;
  sellerStoresMap: Record<string, SellerStore>;
  usersMap: Record<string, UserProfile>;
  ownStore: SellerStore | null;
  onGoToStoreSettings: () => void;
  onOrderUpdated: (updated: Order) => void;
}

function computePayoutNumbers(order: Order) {
  const gross = Math.max(0, order.subtotal - order.discount_amount);
  const commissionPct = order.commission_percent ?? 10;
  const commissionFee = Math.round((gross * commissionPct) / 100);
  const netSellerPayout = Math.max(0, gross - commissionFee);
  return { gross, commissionPct, commissionFee, netSellerPayout };
}

export default function AdminPayoutsTab({
  orders,
  isAdmin,
  sellerStoresMap,
  usersMap,
  ownStore,
  onGoToStoreSettings,
  onOrderUpdated,
}: AdminPayoutsTabProps) {
  const supabase = useMemo(() => createClient(), []);
  const { showToast } = useStore();

  const [filter, setFilter] = useState<"ALL" | "Pending" | "Settled">("ALL");
  const [utrDrafts, setUtrDrafts] = useState<Record<string, string>>({});
  const [settlingId, setSettlingId] = useState<string | null>(null);

  // Only Delivered & non-Refunded orders are eligible for seller settlement
  const eligibleOrders = useMemo(() => {
    return orders.filter(
      (o) => o.status === "Delivered" && o.return_status !== "Refunded"
    );
  }, [orders]);

  const filteredOrders = useMemo(() => {
    if (filter === "ALL") return eligibleOrders;
    return eligibleOrders.filter(
      (o) => (o.payout_status || "Pending") === filter
    );
  }, [eligibleOrders, filter]);

  const totals = useMemo(() => {
    return eligibleOrders.reduce(
      (acc, order) => {
        const { gross, commissionFee, netSellerPayout } =
          computePayoutNumbers(order);
        acc.gross += gross;
        acc.commission += commissionFee;
        if (order.payout_status === "Settled") {
          acc.settled += netSellerPayout;
        } else {
          acc.pending += netSellerPayout;
        }
        return acc;
      },
      { gross: 0, commission: 0, pending: 0, settled: 0 }
    );
  }, [eligibleOrders]);

  const missingPayoutInfo =
    !isAdmin && !ownStore?.upi_id && !ownStore?.bank_account_number;

  const handleMarkSettled = async (order: Order) => {
    const utr = (utrDrafts[order.id] || "").trim();
    if (utr.length < 4) {
      showToast(
        "Enter the Bank / UPI UTR reference number (min. 4 characters).",
        "error"
      );
      return;
    }

    setSettlingId(order.id);
    const settledAt = new Date().toISOString();
    const { error } = await supabase
      .from("orders")
      .update({
        payout_status: "Settled",
        payout_utr: utr,
        payout_settled_at: settledAt,
        updated_at: settledAt,
      })
      .eq("id", order.id);
    setSettlingId(null);

    if (error) {
      showToast(`Failed to mark settled: ${error.message}`, "error");
      return;
    }

    onOrderUpdated({
      ...order,
      payout_status: "Settled",
      payout_utr: utr,
      payout_settled_at: settledAt,
    });
    showToast(`Payout for ${order.order_number} marked as Settled!`);
  };

  return (
    <div className="space-y-6">
      {/* Seller Reminder if UPI / Bank not configured */}
      {missingPayoutInfo && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xs flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950">
          <span className="font-bold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            Add your UPI ID or Bank Account in Store Profile so we can transfer
            your delivered order earnings.
          </span>
          <button
            type="button"
            onClick={onGoToStoreSettings}
            className="font-extrabold uppercase text-[#FF3F6C] underline cursor-pointer"
          >
            Add Payout Details
          </button>
        </div>
      )}

      {/* Payout KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 bg-white border border-gray-200 rounded-sm">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-[#7E818C]">
            <span>Delivered Sales</span>
            <IndianRupee className="w-4 h-4 text-[#282C3F]" />
          </div>
          <p className="text-xl font-extrabold text-[#282C3F] mt-1.5">
            {formatINR(totals.gross)}
          </p>
        </div>

        <div className="p-4 bg-white border border-gray-200 rounded-sm">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-[#7E818C]">
            <span>Platform Commission</span>
            <Wallet className="w-4 h-4 text-[#526CD0]" />
          </div>
          <p className="text-xl font-extrabold text-[#282C3F] mt-1.5">
            {formatINR(totals.commission)}
          </p>
        </div>

        <div className="p-4 bg-white border border-gray-200 rounded-sm">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-[#7E818C]">
            <span>Pending Payout</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-xl font-extrabold text-amber-700 mt-1.5">
            {formatINR(totals.pending)}
          </p>
        </div>

        <div className="p-4 bg-white border border-gray-200 rounded-sm">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-[#7E818C]">
            <span>Total Settled</span>
            <CheckCircle2 className="w-4 h-4 text-[#03A685]" />
          </div>
          <p className="text-xl font-extrabold text-[#03A685] mt-1.5">
            {formatINR(totals.settled)}
          </p>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          {(["ALL", "Pending", "Settled"] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilter(st)}
              className={`px-3.5 py-1.5 rounded-xs text-xs font-extrabold uppercase tracking-wider border cursor-pointer ${
                filter === st
                  ? "bg-[#282C3F] text-white border-[#282C3F]"
                  : "bg-white text-[#535766] border-gray-300 hover:border-[#282C3F]"
              }`}
            >
              {st}
            </button>
          ))}
        </div>
        <p className="text-xs text-[#7E818C]">
          Showing delivered orders eligible for payout ({filteredOrders.length})
        </p>
      </div>

      {/* Payout Ledger Table */}
      {filteredOrders.length === 0 ? (
        <div className="py-16 text-center border border-dashed border-gray-300 rounded-sm bg-white">
          <Wallet className="w-10 h-10 text-gray-300 mx-auto mb-3" />
          <p className="text-sm font-bold text-[#282C3F]">
            No payout entries yet
          </p>
          <p className="text-xs text-[#535766] mt-1">
            Orders appear in the settlement ledger as soon as they are marked{" "}
            <strong>Delivered</strong>.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto border border-gray-200 rounded-sm bg-white">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#FAFBFC] border-b border-gray-200 text-[11px] font-extrabold uppercase tracking-wider text-[#535766]">
                <th className="py-3.5 px-4">Order</th>
                {isAdmin && <th className="py-3.5 px-4">Shopkeeper &amp; UPI/Bank</th>}
                <th className="py-3.5 px-4">Gross</th>
                <th className="py-3.5 px-4">Commission</th>
                <th className="py-3.5 px-4">Net Payout</th>
                <th className="py-3.5 px-4">Status / Settlement</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {filteredOrders.map((order) => {
                const { gross, commissionPct, commissionFee, netSellerPayout } =
                  computePayoutNumbers(order);
                const sellerId = order.seller_id || "";
                const storeInfo = sellerId ? sellerStoresMap[sellerId] : null;
                const sellerUser = sellerId ? usersMap[sellerId] : null;
                const isSettled = order.payout_status === "Settled";

                return (
                  <tr key={order.id} className="hover:bg-gray-50/70 align-top">
                    <td className="py-3.5 px-4 text-xs">
                      <p className="font-extrabold text-[#282C3F] text-sm">
                        {order.order_number}
                      </p>
                      <p className="text-[#7E818C] mt-0.5">
                        {order.payment_method} ({order.payment_status})
                      </p>
                      <p className="text-[11px] text-[#7E818C]">
                        Delivered:{" "}
                        {new Date(
                          order.delivered_at || order.created_at
                        ).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </p>
                    </td>

                    {isAdmin && (
                      <td className="py-3.5 px-4 text-xs">
                        <p className="font-bold text-[#282C3F]">
                          {storeInfo?.shop_name ||
                            sellerUser?.full_name ||
                            "Store Owner"}
                        </p>
                        {storeInfo?.upi_id ? (
                          <p className="text-[#03A685] font-semibold mt-0.5">
                            UPI: {storeInfo.upi_id}
                          </p>
                        ) : storeInfo?.bank_account_number ? (
                          <p className="text-[#535766] mt-0.5">
                            A/C: {storeInfo.bank_account_number} (
                            {storeInfo.bank_ifsc})
                          </p>
                        ) : (
                          <p className="text-amber-700 text-[11px] mt-0.5">
                            No UPI/Bank added yet
                          </p>
                        )}
                      </td>
                    )}

                    <td className="py-3.5 px-4 text-xs font-bold text-[#282C3F]">
                      {formatINR(gross)}
                    </td>

                    <td className="py-3.5 px-4 text-xs text-red-600 font-semibold">
                      -{formatINR(commissionFee)} ({commissionPct}%)
                    </td>

                    <td className="py-3.5 px-4 text-sm font-extrabold text-[#03A685]">
                      {formatINR(netSellerPayout)}
                    </td>

                    <td className="py-3.5 px-4 text-xs">
                      {isSettled ? (
                        <div>
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-xs bg-emerald-50 text-emerald-700 font-extrabold uppercase text-[11px]">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Settled
                          </span>
                          {order.payout_utr && (
                            <p className="text-[11px] text-[#535766] mt-1">
                              UTR:{" "}
                              <code className="font-bold text-[#282C3F]">
                                {order.payout_utr}
                              </code>
                            </p>
                          )}
                          {order.payout_settled_at && (
                            <p className="text-[10px] text-[#7E818C]">
                              {new Date(
                                order.payout_settled_at
                              ).toLocaleDateString("en-IN", {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              })}
                            </p>
                          )}
                        </div>
                      ) : isAdmin ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <input
                            type="text"
                            value={utrDrafts[order.id] || ""}
                            onChange={(e) =>
                              setUtrDrafts((prev) => ({
                                ...prev,
                                [order.id]: e.target.value,
                              }))
                            }
                            placeholder="Enter UTR / Ref No."
                            className="w-36 border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-2 py-1.5 text-xs outline-none"
                          />
                          <button
                            type="button"
                            disabled={settlingId === order.id}
                            onClick={() => handleMarkSettled(order)}
                            className="px-3 py-1.5 bg-[#14958F] hover:bg-[#117e79] text-white text-[11px] font-extrabold uppercase rounded-xs inline-flex items-center gap-1 disabled:opacity-50 cursor-pointer"
                          >
                            {settlingId === order.id && (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            )}
                            Mark Settled
                          </button>
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-xs bg-amber-50 text-amber-800 font-extrabold uppercase text-[11px]">
                          <Clock className="w-3.5 h-3.5" /> Pending Payout
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}