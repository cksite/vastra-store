"use client";

import React, { useState, useMemo } from "react";
import {
  MessageSquare,
  Search,
  RefreshCw,
  CheckCircle2,
  Clock,
  Reply,
  Trash2,
  Loader2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { ContactMessage } from "@/types";
import { useStore } from "@/context/StoreContext";

interface AdminMessagesTabProps {
  messages: ContactMessage[];
  onMessagesChanged: (next: ContactMessage[]) => void;
  onRefresh: () => void;
}

export default function AdminMessagesTab({
  messages,
  onMessagesChanged,
  onRefresh,
}: AdminMessagesTabProps) {
  const supabase = useMemo(() => createClient(), []);
  const { showToast } = useStore();

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "open" | "resolved">(
    "all"
  );
  const [busyId, setBusyId] = useState<string | null>(null);

  const openCount = useMemo(
    () => messages.filter((m) => m.status === "open").length,
    [messages]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return messages.filter((m) => {
      if (statusFilter !== "all" && m.status !== statusFilter) return false;
      if (q) {
        const hay =
          `${m.name} ${m.email} ${m.subject} ${m.message} ${m.order_number || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [messages, searchQuery, statusFilter]);

  const handleToggleStatus = async (msg: ContactMessage) => {
    const nextStatus = msg.status === "open" ? "resolved" : "open";
    setBusyId(msg.id);

    const { error } = await supabase
      .from("contact_messages")
      .update({
        status: nextStatus,
        updated_at: new Date().toISOString(),
      })
      .eq("id", msg.id);

    setBusyId(null);

    if (error) {
      showToast(`Could not update ticket: ${error.message}`, "error");
      return;
    }

    onMessagesChanged(
      messages.map((m) =>
        m.id === msg.id ? { ...m, status: nextStatus } : m
      )
    );
    showToast(
      nextStatus === "resolved"
        ? "Inquiry marked as Resolved"
        : "Inquiry reopened",
      "info"
    );
  };

  const handleDelete = async (msg: ContactMessage) => {
    if (!window.confirm(`Delete message from ${msg.name} (${msg.email})?`)) {
      return;
    }

    setBusyId(msg.id);
    const { error } = await supabase
      .from("contact_messages")
      .delete()
      .eq("id", msg.id);
    setBusyId(null);

    if (error) {
      showToast(`Could not delete message: ${error.message}`, "error");
      return;
    }

    onMessagesChanged(messages.filter((m) => m.id !== msg.id));
    showToast("Message deleted", "info");
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by customer name, email, order ID, or message..."
            className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs pl-9 pr-3 py-2 text-sm outline-none bg-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(["all", "open", "resolved"] as const).map((st) => {
            const count =
              st === "all"
                ? messages.length
                : st === "open"
                ? openCount
                : messages.length - openCount;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-xs text-xs font-extrabold uppercase tracking-wider border cursor-pointer transition-colors ${
                  statusFilter === st
                    ? "bg-[#282C3F] text-white border-[#282C3F]"
                    : "bg-white text-[#535766] border-gray-300 hover:border-[#282C3F]"
                }`}
              >
                {st} ({count})
              </button>
            );
          })}

          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-gray-300 hover:border-[#282C3F] rounded-xs text-xs font-bold text-[#282C3F] bg-white cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>
      </div>

      {/* Messages List */}
      {filtered.length === 0 ? (
        <div className="py-16 text-center border border-dashed border-gray-300 rounded-sm bg-white">
          <MessageSquare className="w-10 h-10 text-gray-300 mx-auto mb-3" />
          <p className="text-sm font-bold text-[#282C3F]">
            No customer messages in this view
          </p>
          <p className="text-xs text-[#535766] mt-1">
            Submissions from your <strong>/contact</strong> page will appear
            here and also land in vastrastore.india@gmail.com.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((msg) => {
            const isOpen = msg.status === "open";
            const isBusy = busyId === msg.id;

            return (
              <div
                key={msg.id}
                className={`border rounded-sm bg-white p-5 shadow-xs space-y-3 ${
                  isOpen ? "border-amber-200" : "border-gray-200"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-extrabold text-[#282C3F]">
                        {msg.subject}
                      </h3>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-xs text-[10px] font-extrabold uppercase ${
                          isOpen
                            ? "bg-amber-50 text-amber-800"
                            : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {isOpen ? (
                          <Clock className="w-3 h-3" />
                        ) : (
                          <CheckCircle2 className="w-3 h-3" />
                        )}
                        {msg.status}
                      </span>
                      {msg.order_number && (
                        <code className="text-[11px] bg-gray-100 px-1.5 py-0.5 rounded-xs font-bold text-[#282C3F]">
                          {msg.order_number}
                        </code>
                      )}
                    </div>
                    <p className="text-xs text-[#535766] mt-1">
                      <strong>{msg.name}</strong> ({msg.email}) ·{" "}
                      {new Date(msg.created_at).toLocaleString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={`mailto:${encodeURIComponent(
                        msg.email
                      )}?subject=${encodeURIComponent(`Re: ${msg.subject}`)}`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 border border-gray-300 hover:border-[#282C3F] text-xs font-extrabold uppercase text-[#282C3F] rounded-xs"
                    >
                      <Reply className="w-3.5 h-3.5" /> Reply
                    </a>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleToggleStatus(msg)}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-extrabold uppercase rounded-xs disabled:opacity-50 cursor-pointer ${
                        isOpen
                          ? "bg-[#14958F] hover:bg-[#117e79] text-white"
                          : "border border-amber-400 text-amber-800 hover:bg-amber-50"
                      }`}
                    >
                      {isBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      )}
                      {isOpen ? "Mark Resolved" : "Reopen"}
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDelete(msg)}
                      aria-label="Delete message"
                      className="p-1.5 border border-red-200 text-red-600 hover:bg-red-50 rounded-xs disabled:opacity-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="bg-[#FAFBFC] border border-gray-100 rounded-xs p-3.5 text-xs sm:text-sm text-[#282C3F] whitespace-pre-wrap leading-relaxed">
                  {msg.message}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}