"use client";

import React, { useState, useMemo } from "react";
import {
  Mail,
  MailOpen,
  MousePointerClick,
  Search,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Gauge,
} from "lucide-react";
import { EmailLog } from "@/types";

interface AdminEmailsTabProps {
  logs: EmailLog[];
  onRefresh: () => void;
}

const GMAIL_DAILY_LIMIT = 500;

const EVENT_LABELS: Record<string, string> = {
  order_placed_customer: "Order Confirmed (Customer)",
  order_placed_seller: "New Order Alert (Seller)",
  order_status_updated: "Order Status / Shipped",
  order_cancelled_customer: "Cancelled (Customer)",
  order_cancelled_seller: "Cancelled (Seller)",
  return_requested: "Return Requested (Seller)",
  return_status_updated: "Return Decision (Customer)",
  seller_approved: "Shopkeeper Approved",
  admin_test: "Admin SMTP Test",
};

function formatIST(dateStr: string | null | undefined): string {
  if (!dateStr) return "";
  return new Date(dateStr).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function AdminEmailsTab({
  logs,
  onRefresh,
}: AdminEmailsTabProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState<
    "ALL" | "OPENED" | "CLICKED" | "UNOPENED" | "FAILED"
  >("ALL");

  const stats = useMemo(() => {
    const cutoff24h = Date.now() - 24 * 60 * 60 * 1000;
    let sentLast24h = 0;
    let totalSent = 0;
    let totalFailed = 0;
    let openedCount = 0;
    let clickedCount = 0;

    for (const log of logs) {
      if (log.status === "sent") {
        totalSent += 1;
        if (new Date(log.created_at).getTime() >= cutoff24h) {
          sentLast24h += 1;
        }
        if (log.open_count > 0 || log.opened_at) openedCount += 1;
        if (log.click_count > 0 || log.clicked_at) clickedCount += 1;
      } else {
        totalFailed += 1;
      }
    }

    const openRate =
      totalSent > 0 ? Math.round((openedCount / totalSent) * 100) : 0;
    const clickRate =
      totalSent > 0 ? Math.round((clickedCount / totalSent) * 100) : 0;

    return {
      sentLast24h,
      totalSent,
      totalFailed,
      openedCount,
      clickedCount,
      openRate,
      clickRate,
    };
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs.filter((log) => {
      if (filter === "OPENED" && !(log.open_count > 0 || log.opened_at)) {
        return false;
      }
      if (filter === "CLICKED" && !(log.click_count > 0 || log.clicked_at)) {
        return false;
      }
      if (
        filter === "UNOPENED" &&
        (log.status !== "sent" || log.open_count > 0 || Boolean(log.opened_at))
      ) {
        return false;
      }
      if (filter === "FAILED" && log.status !== "failed") {
        return false;
      }

      if (q) {
        const hay =
          `${log.recipient_email} ${log.subject} ${log.order_number || ""} ${log.event_type}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, searchQuery, filter]);

  const quotaPct = Math.min(
    100,
    Math.round((stats.sentLast24h / GMAIL_DAILY_LIMIT) * 100)
  );

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 bg-white border border-gray-200 rounded-sm">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-[#7E818C]">
            <span>Sent (Last 24h)</span>
            <Gauge
              className={`w-4 h-4 ${
                quotaPct >= 80 ? "text-red-600" : "text-[#14958F]"
              }`}
            />
          </div>
          <p className="text-xl font-extrabold text-[#282C3F] mt-1.5">
            {stats.sentLast24h}{" "}
            <span className="text-xs font-bold text-[#7E818C]">
              / {GMAIL_DAILY_LIMIT}
            </span>
          </p>
          <div className="w-full h-1.5 bg-gray-100 rounded-full mt-2 overflow-hidden">
            <div
              className={`h-full transition-all ${
                quotaPct >= 80 ? "bg-red-500" : "bg-[#14958F]"
              }`}
              style={{ width: `${quotaPct}%` }}
            />
          </div>
        </div>

        <div className="p-4 bg-white border border-gray-200 rounded-sm">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-[#7E818C]">
            <span>Emails Delivered</span>
            <Mail className="w-4 h-4 text-[#282C3F]" />
          </div>
          <p className="text-xl font-extrabold text-[#282C3F] mt-1.5">
            {stats.totalSent}
          </p>
          <p className="text-[11px] text-[#7E818C] mt-0.5">
            {stats.totalFailed > 0 ? (
              <span className="text-red-600 font-bold">
                {stats.totalFailed} failed
              </span>
            ) : (
              "0 failed sends"
            )}
          </p>
        </div>

        <div className="p-4 bg-white border border-gray-200 rounded-sm">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-[#7E818C]">
            <span>Open Rate</span>
            <MailOpen className="w-4 h-4 text-[#526CD0]" />
          </div>
          <p className="text-xl font-extrabold text-[#282C3F] mt-1.5">
            {stats.openRate}%
          </p>
          <p className="text-[11px] text-[#7E818C] mt-0.5">
            {stats.openedCount} of {stats.totalSent} opened
          </p>
        </div>

        <div className="p-4 bg-white border border-gray-200 rounded-sm">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-[#7E818C]">
            <span>Click Rate</span>
            <MousePointerClick className="w-4 h-4 text-[#FF3F6C]" />
          </div>
          <p className="text-xl font-extrabold text-[#282C3F] mt-1.5">
            {stats.clickRate}%
          </p>
          <p className="text-[11px] text-[#7E818C] mt-0.5">
            {stats.clickedCount} of {stats.totalSent} clicked a link
          </p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by email, Order ID, or subject..."
            className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs pl-9 pr-3 py-2 text-sm outline-none bg-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={filter}
            onChange={(e) =>
              setFilter(
                e.target.value as
                  | "ALL"
                  | "OPENED"
                  | "CLICKED"
                  | "UNOPENED"
                  | "FAILED"
              )
            }
            className="border border-gray-300 rounded-xs px-3 py-2 text-xs font-bold text-[#282C3F] bg-white outline-none"
          >
            <option value="ALL">All Emails ({logs.length})</option>
            <option value="OPENED">Opened ({stats.openedCount})</option>
            <option value="CLICKED">Clicked ({stats.clickedCount})</option>
            <option value="UNOPENED">
              Not Opened ({Math.max(0, stats.totalSent - stats.openedCount)})
            </option>
            <option value="FAILED">Failed ({stats.totalFailed})</option>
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

      <p className="text-[11px] text-[#7E818C]">
        Note: Click tracking reflects real button/link taps. Open counts depend
        on the recipient&apos;s mail client loading images (Apple Mail may
        pre-load pixels automatically).
      </p>

      {/* Logs Table */}
      {filteredLogs.length === 0 ? (
        <div className="py-16 text-center border border-dashed border-gray-300 rounded-sm bg-white">
          <Mail className="w-10 h-10 text-gray-300 mx-auto mb-3" />
          <p className="text-sm font-bold text-[#282C3F]">
            No email logs match this filter yet
          </p>
          <p className="text-xs text-[#535766] mt-1">
            Every order, tracking update, return, and test email sent from
            Vastra will appear here with live open &amp; click metrics.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto border border-gray-200 rounded-sm bg-white">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#FAFBFC] border-b border-gray-200 text-[11px] font-extrabold uppercase tracking-wider text-[#535766]">
                <th className="py-3.5 px-4">Sent At (IST)</th>
                <th className="py-3.5 px-4">Recipient &amp; Subject</th>
                <th className="py-3.5 px-4">Event / Order</th>
                <th className="py-3.5 px-4">Delivery</th>
                <th className="py-3.5 px-4">Opened</th>
                <th className="py-3.5 px-4">Clicked</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {filteredLogs.map((log) => {
                const isOpened = log.open_count > 0 || Boolean(log.opened_at);
                const isClicked =
                  log.click_count > 0 || Boolean(log.clicked_at);

                return (
                  <tr key={log.id} className="hover:bg-gray-50/70 align-top">
                    <td className="py-3.5 px-4 text-xs text-[#535766] whitespace-nowrap">
                      {formatIST(log.created_at)}
                    </td>

                    <td className="py-3.5 px-4 text-xs max-w-xs">
                      <p className="font-bold text-[#282C3F] truncate">
                        {log.recipient_email}
                      </p>
                      <p className="text-[#535766] truncate mt-0.5">
                        {log.subject}
                      </p>
                      {log.error_message && (
                        <p className="text-red-600 text-[11px] mt-1 break-words">
                          {log.error_message}
                        </p>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-xs">
                      <span className="font-bold text-[#282C3F] block">
                        {EVENT_LABELS[log.event_type] || log.event_type}
                      </span>
                      {log.order_number && (
                        <code className="text-[11px] text-[#535766] bg-gray-100 px-1.5 py-0.5 rounded-xs mt-1 inline-block font-bold">
                          {log.order_number}
                        </code>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-xs">
                      {log.status === "sent" ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-xs bg-emerald-50 text-emerald-700 font-extrabold uppercase text-[10px]">
                          <CheckCircle2 className="w-3 h-3" /> Sent (
                          {log.provider})
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-xs bg-red-50 text-red-700 font-extrabold uppercase text-[10px]">
                          <AlertCircle className="w-3 h-3" /> Failed
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-xs">
                      {isOpened ? (
                        <div>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-xs bg-blue-50 text-blue-700 font-extrabold text-[10px] uppercase">
                            <MailOpen className="w-3 h-3" /> Opened (
                            {log.open_count}x)
                          </span>
                          {log.opened_at && (
                            <p className="text-[10px] text-[#7E818C] mt-1">
                              {formatIST(log.opened_at)}
                            </p>
                          )}
                        </div>
                      ) : (
                        <span className="text-[11px] text-[#7E818C]">
                          Not opened yet
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-xs max-w-[180px]">
                      {isClicked ? (
                        <div>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-xs bg-pink-50 text-[#FF3F6C] font-extrabold text-[10px] uppercase">
                            <MousePointerClick className="w-3 h-3" /> Clicked (
                            {log.click_count}x)
                          </span>
                          {log.clicked_at && (
                            <p className="text-[10px] text-[#7E818C] mt-1">
                              {formatIST(log.clicked_at)}
                            </p>
                          )}
                          {log.last_clicked_url && (
                            <p
                              title={log.last_clicked_url}
                              className="text-[10px] text-[#535766] truncate mt-0.5"
                            >
                              {log.last_clicked_url.replace(/^https?:\/\//, "")}
                            </p>
                          )}
                        </div>
                      ) : (
                        <span className="text-[11px] text-[#7E818C]">—</span>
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