"use client";

import React, { useState, useEffect } from "react";
import { Mail, MapPin, Clock, CheckCircle2, Send, Loader2 } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { STORE_NAME } from "@/lib/utils";

const TOPICS = [
  "Order Status / Delivery Delay",
  "Return / Exchange / Refund",
  "Product Size or Fabric Question",
  "Shopkeeper / Seller Inquiry",
  "General Feedback",
];

export default function ContactPage() {
  const { user, profile } = useStore();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [orderNumber, setOrderNumber] = useState("");
  const [subject, setSubject] = useState(TOPICS[0]);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [submitted, setSubmitted] = useState(false);

 useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const queryEmail = params.get("email")?.trim().toLowerCase();
      const querySubject = params.get("subject")?.trim();

      if (queryEmail) {
        setEmail(queryEmail);
      } else if (user?.email && !email) {
        setEmail(user.email);
      }

      if (querySubject && TOPICS.includes(querySubject)) {
        setSubject(querySubject);
      }
    }

    if (profile?.full_name && !name) {
      setName(profile.full_name);
    }
  }, [profile, user, name, email]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSubmitting(true);

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          orderNumber,
          subject,
          message,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || "Could not send your message.");
        setSubmitting(false);
        return;
      }

      setSubmitted(true);
      setOrderNumber("");
      setMessage("");
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 lg:px-8 py-10">
      <div className="mb-8 border-b border-gray-200 pb-4">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#282C3F]">
          Contact {STORE_NAME} Support
        </h1>
        <p className="text-sm text-[#535766] mt-1">
          Questions about an order, size, or return? Send us a message and our
          team will reply to your inbox.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Support Info */}
        <div className="lg:col-span-4 space-y-4">
          <div className="p-5 bg-white border border-gray-200 rounded-sm space-y-4 text-xs text-[#535766]">
            <div className="flex items-start gap-3">
              <Mail className="w-4 h-4 text-[#FF3F6C] shrink-0 mt-0.5" />
              <div>
                <p className="font-extrabold text-[#282C3F] uppercase">
                  Support Email
                </p>
                <p className="mt-0.5">vastrastore.india@gmail.com</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Clock className="w-4 h-4 text-[#14958F] shrink-0 mt-0.5" />
              <div>
                <p className="font-extrabold text-[#282C3F] uppercase">
                  Support Hours
                </p>
                <p className="mt-0.5">Mon – Sat, 10:00 AM – 7:00 PM IST</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <MapPin className="w-4 h-4 text-[#FF905A] shrink-0 mt-0.5" />
              <div>
                <p className="font-extrabold text-[#282C3F] uppercase">
                  Fulfillment Network
                </p>
                <p className="mt-0.5">
                  Pan-India delivery from verified local boutiques &amp;
                  sellers.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Contact Form */}
        <div className="lg:col-span-8 bg-white border border-gray-200 rounded-sm p-6">
          {submitted ? (
            <div className="py-10 text-center space-y-3">
              <CheckCircle2 className="w-12 h-12 text-[#14958F] mx-auto" />
              <h2 className="text-lg font-extrabold text-[#282C3F]">
                Message Sent Successfully!
              </h2>
              <p className="text-sm text-[#535766] max-w-md mx-auto">
                Thank you for reaching out. Our support team has received your
                inquiry and will reply to <strong>{email}</strong> shortly.
              </p>
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="mt-3 px-5 py-2.5 bg-[#282C3F] text-white text-xs font-extrabold uppercase tracking-wider rounded-xs cursor-pointer"
              >
                Send Another Message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {errorMsg && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs font-semibold rounded-xs">
                  {errorMsg}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#535766] mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3.5 py-2.5 text-sm outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#535766] mb-1">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3.5 py-2.5 text-sm outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#535766] mb-1">
                    Topic *
                  </label>
                  <select
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3.5 py-2.5 text-sm bg-white outline-none"
                  >
                    {TOPICS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#535766] mb-1">
                    Order ID (Optional)
                  </label>
                  <input
                    type="text"
                    value={orderNumber}
                    onChange={(e) => setOrderNumber(e.target.value)}
                    placeholder="e.g., ORD-20261210-1234"
                    className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3.5 py-2.5 text-sm outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#535766] mb-1">
                  Message *
                </label>
                <textarea
                  rows={5}
                  required
                  minLength={10}
                  maxLength={2500}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Describe how we can help you..."
                  className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs p-3.5 text-sm outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-6 py-3 bg-[#FF3F6C] hover:bg-[#e6325d] text-white text-xs font-extrabold uppercase tracking-wider rounded-xs disabled:opacity-60 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Sending...
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" /> Send Message
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}