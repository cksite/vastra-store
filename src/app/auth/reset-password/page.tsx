"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { Lock, Eye, EyeOff, CheckCircle2, ArrowRight } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useStore } from "@/context/StoreContext";

export default function ResetPasswordPage() {
  const supabase = useMemo(() => createClient(), []);
  const { showToast } = useStore();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (password.length < 6) {
      setErrorMsg("Password must be at least 6 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg("Passwords do not match.");
      return;
    }

    setSaving(true);
    const { error } = await supabase.auth.updateUser({ password });
    setSaving(false);

    if (error) {
      setErrorMsg(
        error.message ||
          "Reset link expired or invalid. Please request a new password reset link."
      );
      return;
    }

    setDone(true);
    showToast("Password updated successfully!");
  };

  return (
    <div className="min-h-[75vh] bg-gradient-to-b from-[#FFF0F4] via-white to-white py-12 px-4 flex items-center justify-center">
      <div className="w-full max-w-md bg-white border border-gray-200 rounded-sm shadow-xl p-6 sm:p-8">
        {done ? (
          <div className="text-center py-4">
            <CheckCircle2 className="w-12 h-12 text-[#14958F] mx-auto mb-3" />
            <h1 className="text-xl font-extrabold text-[#282C3F]">
              Password Updated
            </h1>
            <p className="text-sm text-[#535766] mt-2">
              Your password has been changed successfully. You can now continue
              shopping with your account.
            </p>
            <Link
              href="/"
              className="inline-flex items-center gap-2 mt-6 px-6 py-3 bg-[#FF3F6C] hover:bg-[#e6325d] text-white text-xs font-extrabold uppercase tracking-wider rounded-xs"
            >
              Continue Shopping <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <>
            <h1 className="text-xl font-extrabold text-[#282C3F]">
              Set a New Password
            </h1>
            <p className="text-xs text-[#535766] mt-1 mb-6">
              Choose a strong password (minimum 6 characters) for your account.
            </p>

            {errorMsg && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-xs font-semibold rounded-xs">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleReset} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase text-[#535766] mb-1.5">
                  New Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter new password"
                    className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs pl-10 pr-10 py-2.5 text-sm outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label="Toggle password visibility"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-[#282C3F]"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-[#535766] mb-1.5">
                  Confirm New Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs pl-10 pr-3 py-2.5 text-sm outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-3 bg-[#FF3F6C] hover:bg-[#e6325d] text-white text-xs font-extrabold uppercase tracking-wider rounded-xs transition-colors disabled:opacity-60 cursor-pointer"
              >
                {saving ? "Updating Password..." : "Update Password"}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}