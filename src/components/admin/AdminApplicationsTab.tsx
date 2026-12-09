"use client";

import React, { useState, useMemo } from "react";
import {
  CheckCircle2,
  XCircle,
  Clock,
  Store,
  MapPin,
  Phone,
  Loader2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { SellerApplication } from "@/types";
import { triggerEmailNotification } from "@/lib/notifyClient";
import { useStore } from "@/context/StoreContext";

interface AdminApplicationsTabProps {
  applications: SellerApplication[];
  onUpdated: () => Promise<void>;
}

export default function AdminApplicationsTab({
  applications,
  onUpdated,
}: AdminApplicationsTabProps) {
  const supabase = useMemo(() => createClient(), []);
  const { showToast } = useStore();

  const [filter, setFilter] = useState<
    "all" | "pending" | "approved" | "rejected"
  >("all");
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    if (filter === "all") return applications;
    return applications.filter((a) => a.status === filter);
  }, [applications, filter]);

  const handleApprove = async (app: SellerApplication) => {
    setBusyId(app.id);
    const { error } = await supabase.rpc("approve_seller_application", {
      p_app_id: app.id,
    });
    setBusyId(null);

    if (error) {
      showToast(`Approval failed: ${error.message}`, "error");
      return;
    }

    triggerEmailNotification({
      event: "seller_approved",
      applicationId: app.id,
    });
    showToast(`Approved "${app.shop_name}" — Seller Panel unlocked & emailed!`);
    await onUpdated();
  };

  const handleReject = async (app: SellerApplication) => {
    if (
      !window.confirm(`Reject shopkeeper application for "${app.shop_name}"?`)
    ) {
      return;
    }

    setBusyId(app.id);
    const { error } = await supabase
      .from("seller_applications")
      .update({ status: "rejected", updated_at: new Date().toISOString() })
      .eq("id", app.id);
    setBusyId(null);

    if (error) {
      showToast(`Could not reject: ${error.message}`, "error");
      return;
    }

    showToast(`Application for "${app.shop_name}" marked as rejected.`, "info");
    await onUpdated();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(["all", "pending", "approved", "rejected"] as const).map((st) => {
            const count =
              st === "all"
                ? applications.length
                : applications.filter((a) => a.status === st).length;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setFilter(st)}
                className={`px-3.5 py-1.5 rounded-xs text-xs font-extrabold uppercase tracking-wider border cursor-pointer transition-colors ${
                  filter === st
                    ? "bg-[#282C3F] text-white border-[#282C3F]"
                    : "bg-white text-[#535766] border-gray-300 hover:border-[#282C3F]"
                }`}
              >
                {st} ({count})
              </button>
            );
          })}
        </div>

        <p className="text-xs text-[#535766]">
          Public onboarding link:{" "}
          <code className="bg-gray-100 px-2 py-0.5 rounded-xs font-bold text-[#282C3F]">
            /sell
          </code>
        </p>
      </div>

      {filtered.length === 0 ? (
        <div className="py-16 text-center border border-dashed border-gray-300 rounded-sm bg-white">
          <Store className="w-10 h-10 text-gray-300 mx-auto mb-3" />
          <p className="text-sm font-bold text-[#282C3F]">
            No shopkeeper applications in this view
          </p>
          <p className="text-xs text-[#535766] mt-1">
            Share your <strong>/sell</strong> page with local boutique owners to
            receive applications here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((app) => (
            <div
              key={app.id}
              className="border border-gray-200 rounded-sm bg-white p-5 flex flex-col justify-between gap-4 shadow-xs"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-extrabold text-[#282C3F]">
                      {app.shop_name}
                    </h3>
                    <p className="text-xs text-[#535766]">
                      Owner: <strong>{app.owner_name}</strong> · Applied{" "}
                      {new Date(app.created_at).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </p>
                  </div>

                  <span
                    className={`px-2.5 py-1 rounded-xs text-[11px] font-extrabold uppercase inline-flex items-center gap-1 shrink-0 ${
                      app.status === "approved"
                        ? "bg-emerald-50 text-emerald-700"
                        : app.status === "rejected"
                        ? "bg-red-50 text-red-700"
                        : "bg-amber-50 text-amber-800"
                    }`}
                  >
                    {app.status === "approved" ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : app.status === "rejected" ? (
                      <XCircle className="w-3.5 h-3.5" />
                    ) : (
                      <Clock className="w-3.5 h-3.5" />
                    )}
                    {app.status}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#535766] bg-[#FAFBFC] p-3 rounded-xs border border-gray-100">
                  <p className="flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-[#FF3F6C]" /> +91{" "}
                    {app.phone}
                  </p>
                  <p className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#14958F]" /> {app.city}
                    , {app.state} {app.pincode ? `(${app.pincode})` : ""}
                  </p>
                  {app.gstin && (
                    <p className="sm:col-span-2">
                      <strong>GSTIN:</strong>{" "}
                      <code className="bg-white px-1.5 py-0.5 border border-gray-200 rounded-xs font-bold">
                        {app.gstin}
                      </code>
                    </p>
                  )}
                </div>

                {app.business_note && (
                  <p className="text-xs text-[#535766] leading-relaxed">
                    <strong className="text-[#282C3F]">Catalog Note:</strong>{" "}
                    {app.business_note}
                  </p>
                )}
              </div>

              {app.status !== "approved" && (
                <div className="pt-3 border-t border-gray-100 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={busyId === app.id}
                    onClick={() => handleApprove(app)}
                    className="flex-1 py-2.5 px-4 bg-[#14958F] hover:bg-[#117e79] text-white text-xs font-extrabold uppercase tracking-wider rounded-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    {busyId === app.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    )}
                    Approve &amp; Grant Seller Access
                  </button>

                  {app.status === "pending" && (
                    <button
                      type="button"
                      disabled={busyId === app.id}
                      onClick={() => handleReject(app)}
                      className="py-2.5 px-4 border border-red-300 text-red-600 hover:bg-red-50 text-xs font-extrabold uppercase tracking-wider rounded-xs disabled:opacity-50 cursor-pointer"
                    >
                      Reject
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}