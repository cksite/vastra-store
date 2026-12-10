"use client";

import React, { useState, useMemo } from "react";
import {
  Search,
  Ban,
  ShieldCheck,
  Trash2,
  Loader2,
  AlertTriangle,
  Plus,
} from "lucide-react";
import { BannedEmail, UserProfile, UserRole } from "@/types";
import { useStore } from "@/context/StoreContext";

interface AdminUsersTabProps {
  currentUserId: string;
  users: UserProfile[];
  bannedEmails: BannedEmail[];
  onRoleChange: (targetUser: UserProfile, newRole: UserRole) => Promise<void>;
  updatingRoleId: string | null;
  onRefresh: () => Promise<void>;
}

export default function AdminUsersTab({
  currentUserId,
  users,
  bannedEmails,
  onRoleChange,
  updatingRoleId,
  onRefresh,
}: AdminUsersTabProps) {
  const { showToast } = useStore();

  const [userSearch, setUserSearch] = useState("");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [manualEmail, setManualEmail] = useState("");
  const [manualReason, setManualReason] = useState("");

  const bannedSet = useMemo(() => {
    return new Set(bannedEmails.map((b) => b.email.toLowerCase()));
  }, [bannedEmails]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) =>
      `${u.full_name} ${u.email} ${u.role} ${u.is_banned ? "banned" : ""}`
        .toLowerCase()
        .includes(q)
    );
  }, [users, userSearch]);

  const callAdminUsersApi = async (payload: Record<string, unknown>) => {
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || "Action failed");
    }
    return data;
  };

  const handleBanUser = async (target: UserProfile) => {
    const reason = window.prompt(
      `Ban ${target.email}? They will be logged out immediately and blocked from logging in or creating a new account with this email.\n\nOptional ban reason:`,
      "Policy violation / suspicious activity"
    );
    if (reason === null) return;

    setBusyKey(`ban-${target.id}`);
    try {
      await callAdminUsersApi({
        action: "ban",
        userId: target.id,
        email: target.email,
        reason: reason.trim() || "Banned by store administrator",
      });
      showToast(`Banned ${target.email}`, "info");
      await onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Ban failed", "error");
    } finally {
      setBusyKey(null);
    }
  };

  const handleUnban = async (email: string, userId?: string) => {
    if (!window.confirm(`Unban ${email}? They will be allowed back in.`)) {
      return;
    }

    setBusyKey(`unban-${userId || email}`);
    try {
      await callAdminUsersApi({
        action: "unban",
        ...(userId ? { userId } : {}),
        email,
      });
      showToast(`Unbanned ${email}`);
      await onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Unban failed", "error");
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteUser = async (target: UserProfile) => {
    const isCurrentlyBanned =
      target.is_banned || bannedSet.has(target.email.toLowerCase());

    const confirmed = window.confirm(
      `Permanently delete user "${target.full_name || target.email}" (${target.email})?\n\n${
        isCurrentlyBanned
          ? "Note: Their email is currently banned and will remain blocked from re-registering until you unban it below."
          : "Their login, cart, wishlist, and any seller listings will be permanently removed."
      }`
    );
    if (!confirmed) return;

    setBusyKey(`del-${target.id}`);
    try {
      await callAdminUsersApi({
        action: "delete",
        userId: target.id,
        email: target.email,
        keepBanned: isCurrentlyBanned,
      });
      showToast(`Deleted user ${target.email}`, "info");
      await onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Delete failed", "error");
    } finally {
      setBusyKey(null);
    }
  };

  const handleManualBanEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = manualEmail.trim().toLowerCase();
    if (!cleaned || !cleaned.includes("@")) {
      showToast("Enter a valid email address to ban.", "error");
      return;
    }

    const matchedUser = users.find((u) => u.email.toLowerCase() === cleaned);
    setBusyKey("manual-ban");
    try {
      await callAdminUsersApi({
        action: "ban",
        ...(matchedUser ? { userId: matchedUser.id } : {}),
        email: cleaned,
        reason: manualReason.trim() || "Email blocked by administrator",
      });
      setManualEmail("");
      setManualReason("");
      showToast(`Email ${cleaned} added to ban list`, "info");
      await onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not ban email", "error");
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* Users Search + Table */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[240px] max-w-md">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Search users by name, email, role, or banned..."
              className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs pl-9 pr-3 py-2 text-sm outline-none bg-white"
            />
          </div>
          <p className="text-xs text-[#535766]">
            Manage roles, ban/unban abusive accounts, or permanently delete
            users.
          </p>
        </div>

        <div className="overflow-x-auto border border-gray-200 rounded-sm bg-white">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#FAFBFC] border-b border-gray-200 text-[11px] font-extrabold uppercase tracking-wider text-[#535766]">
                <th className="py-3.5 px-4">User</th>
                <th className="py-3.5 px-4">Email</th>
                <th className="py-3.5 px-4">Role &amp; Status</th>
                <th className="py-3.5 px-4">Assign Role</th>
                <th className="py-3.5 px-4 text-right">Moderation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {filteredUsers.map((u) => {
                const isSelf = u.id === currentUserId;
                const isAdminRow = u.role === "admin";
                const isBanned =
                  Boolean(u.is_banned) || bannedSet.has(u.email.toLowerCase());
                const rowBusy =
                  busyKey === `ban-${u.id}` ||
                  busyKey === `unban-${u.id}` ||
                  busyKey === `del-${u.id}`;

                return (
                  <tr
                    key={u.id}
                    className={`hover:bg-gray-50/70 ${
                      isBanned ? "bg-red-50/40" : ""
                    }`}
                  >
                    <td className="py-3.5 px-4 font-bold text-[#282C3F]">
                      {u.full_name || "Unnamed User"}
                      {isSelf && (
                        <span className="ml-2 text-[10px] bg-gray-100 text-[#535766] px-1.5 py-0.5 rounded-xs uppercase">
                          You
                        </span>
                      )}
                      {isBanned && u.banned_reason && (
                        <p className="text-[11px] font-normal text-red-700 mt-0.5">
                          Reason: {u.banned_reason}
                        </p>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-xs text-[#535766]">
                      {u.email}
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-2.5 py-1 rounded-xs text-[11px] font-extrabold uppercase ${
                            u.role === "admin"
                              ? "bg-pink-50 text-[#FF3F6C]"
                              : u.role === "seller"
                              ? "bg-emerald-50 text-[#03A685]"
                              : "bg-gray-100 text-[#535766]"
                          }`}
                        >
                          {u.role === "seller" ? "Shopkeeper" : u.role}
                        </span>

                        {isBanned && (
                          <span className="px-2 py-1 rounded-xs bg-red-100 text-red-700 text-[10px] font-extrabold uppercase inline-flex items-center gap-1">
                            <Ban className="w-3 h-3" /> Banned
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <select
                        disabled={isSelf || updatingRoleId === u.id || rowBusy}
                        value={u.role}
                        onChange={(e) =>
                          onRoleChange(u, e.target.value as UserRole)
                        }
                        className="border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-2.5 py-1.5 text-xs font-bold text-[#282C3F] bg-white outline-none disabled:opacity-50 cursor-pointer"
                      >
                        <option value="customer">Customer</option>
                        <option value="seller">Shopkeeper (Seller)</option>
                        <option value="admin">Super Admin</option>
                      </select>
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      {isSelf || isAdminRow ? (
                        <span className="text-[11px] text-[#7E818C]">
                          Protected
                        </span>
                      ) : (
                        <div className="inline-flex items-center gap-1.5">
                          {isBanned ? (
                            <button
                              type="button"
                              disabled={rowBusy}
                              onClick={() => handleUnban(u.email, u.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#14958F] hover:bg-[#117e79] text-white text-xs font-extrabold uppercase rounded-xs disabled:opacity-50 cursor-pointer"
                            >
                              {rowBusy ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <ShieldCheck className="w-3.5 h-3.5" />
                              )}
                              Unban
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={rowBusy}
                              onClick={() => handleBanUser(u)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-amber-400 text-amber-800 hover:bg-amber-50 text-xs font-extrabold uppercase rounded-xs disabled:opacity-50 cursor-pointer"
                            >
                              {rowBusy ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Ban className="w-3.5 h-3.5" />
                              )}
                              Ban
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={rowBusy}
                            onClick={() => handleDeleteUser(u)}
                            aria-label={`Delete ${u.email}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-red-300 text-red-600 hover:bg-red-50 text-xs font-extrabold uppercase rounded-xs disabled:opacity-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Banned Emails Blacklist Section */}
      <div className="border border-red-200 rounded-sm bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-red-700 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" /> Banned Emails Blacklist (
              {bannedEmails.length})
            </h3>
            <p className="text-xs text-[#535766] mt-0.5">
              Emails listed here cannot log in or create a new account until you
              click Unban.
            </p>
          </div>
        </div>

        {/* Manual Ban Email Form */}
        <form
          onSubmit={handleManualBanEmail}
          className="flex flex-wrap items-center gap-2.5"
        >
          <input
            type="email"
            required
            value={manualEmail}
            onChange={(e) => setManualEmail(e.target.value)}
            placeholder="Block an email directly (e.g., spammer@gmail.com)"
            className="flex-1 min-w-[220px] border border-gray-300 focus:border-red-500 rounded-xs px-3 py-2 text-xs outline-none"
          />
          <input
            type="text"
            value={manualReason}
            onChange={(e) => setManualReason(e.target.value)}
            placeholder="Reason (optional)"
            className="w-56 border border-gray-300 focus:border-red-500 rounded-xs px-3 py-2 text-xs outline-none"
          />
          <button
            type="submit"
            disabled={busyKey === "manual-ban"}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold uppercase rounded-xs disabled:opacity-50 cursor-pointer"
          >
            {busyKey === "manual-ban" ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Plus className="w-3.5 h-3.5" />
            )}
            Ban Email
          </button>
        </form>

        {bannedEmails.length > 0 && (
          <div className="divide-y divide-gray-200 border border-gray-200 rounded-xs">
            {bannedEmails.map((entry) => (
              <div
                key={entry.email}
                className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs bg-[#FAFBFC]"
              >
                <div>
                  <p className="font-extrabold text-[#282C3F]">{entry.email}</p>
                  <p className="text-[11px] text-[#535766]">
                    {entry.reason || "Banned by administrator"} ·{" "}
                    {new Date(entry.created_at).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyKey === `unban-${entry.email}`}
                  onClick={() => handleUnban(entry.email)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#14958F] hover:bg-[#117e79] text-white text-xs font-extrabold uppercase rounded-xs disabled:opacity-50 cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" /> Unban Email
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}