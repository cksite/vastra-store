"use client";

import React, { useState, useEffect, useMemo, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Eye,
  EyeOff,
  Lock,
  Mail,
  User,
  ArrowRight,
  Loader2,
  ArrowLeft,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useStore } from "@/context/StoreContext";
import { STORE_NAME } from "@/lib/utils";

function getSafeRedirect(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return "/";
  }
  return raw;
}

function AuthFormContent() {
  const searchParams = useSearchParams();
  const redirectPath = getSafeRedirect(searchParams.get("redirect"));
  const supabase = useMemo(() => createClient(), []);
  const { user, authLoading, showToast } = useStore();

  const [mode, setMode] = useState<"login" | "signup" | "forgot">("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [infoMsg, setInfoMsg] = useState("");

  useEffect(() => {
    if (!authLoading && user && !redirecting) {
      setRedirecting(true);
      window.location.replace(redirectPath);
    }
  }, [user, authLoading, redirectPath, redirecting]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setInfoMsg("");
    setLoading(true);

    try {
      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(
          email.trim(),
          {
            redirectTo: `${window.location.origin}/auth/callback?next=/auth/reset-password`,
          }
        );
        setLoading(false);
        if (error) {
          setErrorMsg(error.message);
        } else {
          setInfoMsg(
            "Password reset link sent! Check your email inbox (and spam folder) to set a new password."
          );
        }
        return;
      }

      if (mode === "signup") {
        if (fullName.trim().length < 2) {
          setErrorMsg("Please enter your full name.");
          setLoading(false);
          return;
        }
        if (password.length < 6) {
          setErrorMsg("Password must be at least 6 characters.");
          setLoading(false);
          return;
        }

        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { full_name: fullName.trim() },
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(
              redirectPath
            )}`,
          },
        });

        if (error) {
          setErrorMsg(error.message);
          setLoading(false);
        } else if (data.session) {
          showToast(`Welcome to ${STORE_NAME}!`);
          setRedirecting(true);
          window.location.replace(redirectPath);
        } else {
          setInfoMsg(
            "Account created! Please check your email inbox to confirm your account, then sign in."
          );
          setMode("login");
          setLoading(false);
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (error) {
          setErrorMsg(error.message);
          setLoading(false);
        } else {
          showToast("Signed in successfully!");
          setRedirecting(true);
          window.location.replace(redirectPath);
        }
      }
    } catch {
      setErrorMsg("Something went wrong. Please try again.");
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg("");
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(
          redirectPath
        )}`,
      },
    });
    if (error) {
      setErrorMsg(
        "Google Sign-In is not configured yet in Supabase Auth Providers. Use Email & Password above."
      );
    }
  };

  if (redirecting || (!authLoading && user)) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center gap-3 text-sm font-semibold text-[#282C3F]">
        <Loader2 className="w-7 h-7 text-[#FF3F6C] animate-spin" />
        <p>Signing you in...</p>
      </div>
    );
  }

  return (
    <div className="min-h-[80vh] bg-gradient-to-b from-[#FFF0F4] via-white to-white py-12 px-4 flex items-center justify-center">
      <div className="w-full max-w-md bg-white border border-gray-200 rounded-sm shadow-xl overflow-hidden">
        <div className="bg-gradient-to-r from-[#FF3F6C] to-[#FF905A] p-6 text-white">
          <p className="text-[11px] font-extrabold uppercase tracking-widest opacity-90">
            {STORE_NAME} Insider Access
          </p>
          <h1 className="text-2xl font-extrabold mt-1">
            {mode === "login"
              ? "Welcome Back"
              : mode === "signup"
                ? "Create Your Account"
                : "Reset Password"}
          </h1>
          <p className="text-xs text-white/90 mt-1">
            {mode === "forgot" ? (
              "We will email you a secure password recovery link"
            ) : (
              <>
                Flat 10% OFF on your first order with code{" "}
                <strong className="underline">WELCOME10</strong>
              </>
            )}
          </p>
        </div>

        {mode !== "forgot" && (
          <div className="grid grid-cols-2 border-b border-gray-200 text-xs font-extrabold uppercase tracking-wider">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setErrorMsg("");
                setInfoMsg("");
              }}
              className={`py-3.5 text-center border-b-2 transition-colors cursor-pointer ${mode === "login"
                  ? "border-[#FF3F6C] text-[#FF3F6C]"
                  : "border-transparent text-[#535766] hover:text-[#282C3F]"
                }`}
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("signup");
                setErrorMsg("");
                setInfoMsg("");
              }}
              className={`py-3.5 text-center border-b-2 transition-colors cursor-pointer ${mode === "signup"
                  ? "border-[#FF3F6C] text-[#FF3F6C]"
                  : "border-transparent text-[#535766] hover:text-[#282C3F]"
                }`}
            >
              Sign Up
            </button>
          </div>
        )}

        <div className="p-6 sm:p-8">
          {errorMsg && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-xs font-semibold rounded-xs">
              {errorMsg && (
                <div className="p-3.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xs space-y-2">
                  <p className="font-semibold leading-relaxed">{errorMsg}</p>
                  {/ban/i.test(errorMsg) && (
                    <div className="pt-1">
                      <Link
                        href={`/contact?email=${encodeURIComponent(
                          email.trim().toLowerCase()
                        )}&subject=${encodeURIComponent("General Feedback")}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#282C3F] hover:bg-[#1d2030] text-white text-[11px] font-extrabold uppercase tracking-wider rounded-xs"
                      >
                        Contact Support About This Ban
                      </Link>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {infoMsg && (
            <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold rounded-xs">
              {infoMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "signup" && (
              <div>
                <label className="block text-xs font-bold uppercase text-[#535766] mb-1.5">
                  Full Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., Chandan Kumar"
                    className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs pl-10 pr-3 py-2.5 text-sm outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold uppercase text-[#535766] mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs pl-10 pr-3 py-2.5 text-sm outline-none"
                />
              </div>
            </div>

            {mode !== "forgot" && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold uppercase text-[#535766]">
                    Password
                  </label>
                  {mode === "login" && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode("forgot");
                        setErrorMsg("");
                        setInfoMsg("");
                      }}
                      className="text-xs font-bold text-[#FF3F6C] hover:underline cursor-pointer"
                    >
                      Forgot Password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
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
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-[#FF3F6C] hover:bg-[#e6325d] text-white text-xs font-extrabold uppercase tracking-wider rounded-xs flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
            >
              {loading
                ? "Please wait..."
                : mode === "login"
                  ? "Continue to Login"
                  : mode === "signup"
                    ? "Create Account"
                    : "Send Reset Link"}
              {!loading && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>

          {mode === "forgot" ? (
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setErrorMsg("");
                setInfoMsg("");
              }}
              className="w-full mt-4 py-2 text-xs font-bold text-[#535766] hover:text-[#282C3F] inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Login
            </button>
          ) : (
            <>
              <div className="relative my-6">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-gray-200" />
                </div>
                <div className="relative flex justify-center text-[11px] uppercase">
                  <span className="bg-white px-3 text-[#7E818C] font-bold">
                    Or
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleGoogleLogin}
                className="w-full py-2.5 border border-gray-300 hover:border-[#282C3F] rounded-xs text-xs font-bold text-[#282C3F] flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                Continue with Google
              </button>
            </>
          )}

          <p className="text-[11px] text-[#7E818C] text-center mt-5">
            By continuing, you agree to {STORE_NAME}&apos;s{" "}
            <Link href="/terms" className="text-[#FF3F6C] font-bold">
              Terms
            </Link>{" "}
            &amp;{" "}
            <Link href="/privacy-policy" className="text-[#FF3F6C] font-bold">
              Privacy Policy
            </Link>
            .
          </p>
        </div>
      </div>
    </div>
  );
}

export default function AuthPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[60vh] flex items-center justify-center text-sm text-gray-500">
          Loading...
        </div>
      }
    >
      <AuthFormContent />
    </Suspense>
  );
}