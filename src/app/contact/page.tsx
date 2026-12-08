"use client";

import React, { useState } from "react";
import { Mail, MapPin, Clock, Send, CheckCircle2 } from "lucide-react";
import { STORE_NAME } from "@/lib/utils";

export default function ContactPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [orderId, setOrderId] = useState("");
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const supportEmail = `support@${STORE_NAME.toLowerCase()}.in`;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 lg:px-8 py-12">
      <div className="pb-6 border-b border-gray-200 mb-8">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#282C3F]">
          Contact Us &amp; Grievance Support
        </h1>
        <p className="text-sm text-[#535766] mt-1">
          Need help with an order, return, or seller account? Our support team
          responds within 24 hours.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Support Details */}
        <div className="lg:col-span-5 space-y-5">
          <div className="p-5 bg-[#FAFBFC] border border-gray-200 rounded-sm space-y-4 text-sm text-[#535766]">
            <div className="flex items-start gap-3">
              <Mail className="w-5 h-5 text-[#FF3F6C] shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-[#282C3F]">Email Support</p>
                <a
                  href={`mailto:${supportEmail}`}
                  className="text-[#526CD0] font-semibold hover:underline"
                >
                  {supportEmail}
                </a>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Clock className="w-5 h-5 text-[#FF3F6C] shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-[#282C3F]">Support Hours</p>
                <p>Monday – Saturday, 10:00 AM to 7:00 PM IST</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 text-[#FF3F6C] shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-[#282C3F]">Registered Office</p>
                <p>
                  {STORE_NAME} Fashion India, Sector V, Salt Lake, Kolkata, West
                  Bengal – 700091
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Contact Form */}
        <div className="lg:col-span-7 border border-gray-200 rounded-sm p-6 bg-white">
          {submitted ? (
            <div className="py-10 text-center">
              <CheckCircle2 className="w-12 h-12 text-[#14958F] mx-auto mb-3" />
              <h2 className="text-lg font-extrabold text-[#282C3F]">
                Message Received!
              </h2>
              <p className="text-sm text-[#535766] mt-1 max-w-md mx-auto">
                Thank you, {name}. We have logged your inquiry and will get back
                to <strong>{email}</strong> shortly.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSubmitted(false);
                  setName("");
                  setEmail("");
                  setOrderId("");
                  setMessage("");
                }}
                className="mt-5 px-5 py-2 border border-gray-300 text-xs font-extrabold uppercase text-[#282C3F] rounded-xs cursor-pointer"
              >
                Send Another Message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#535766] mb-1">
                    Your Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Full name"
                    className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3 py-2.5 text-sm outline-none"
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
                    className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3 py-2.5 text-sm outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#535766] mb-1">
                  Order ID (Optional)
                </label>
                <input
                  type="text"
                  value={orderId}
                  onChange={(e) => setOrderId(e.target.value)}
                  placeholder="e.g., ORD-A1B2C3D4"
                  className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs px-3 py-2.5 text-sm outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#535766] mb-1">
                  How can we help? *
                </label>
                <textarea
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Describe your question or issue..."
                  className="w-full border border-gray-300 focus:border-[#FF3F6C] rounded-xs p-3 text-sm outline-none"
                />
              </div>

              <button
                type="submit"
                className="inline-flex items-center gap-2 px-6 py-3 bg-[#FF3F6C] hover:bg-[#e6325d] text-white text-xs font-extrabold uppercase tracking-wider rounded-xs cursor-pointer"
              >
                <Send className="w-4 h-4" /> Send Message
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}