import { STORE_NAME } from "@/lib/utils";

export const metadata = {
  title: `Shipping & Delivery Policy — ${STORE_NAME}`,
};

export default function ShippingPolicyPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 lg:px-8 py-12">
      <h1 className="text-2xl sm:text-3xl font-extrabold text-[#282C3F] pb-4 border-b border-gray-200">
        Shipping &amp; Delivery Policy
      </h1>
      <p className="text-xs text-[#7E818C] mt-3">
        Last updated: December 2026
      </p>

      <div className="mt-8 space-y-6 text-sm text-[#535766] leading-relaxed">
        <section>
          <h2 className="text-base font-extrabold text-[#282C3F] mb-2">
            1. Pan-India Serviceability
          </h2>
          <p>
            {STORE_NAME} delivers across serviceable Indian pincodes through
            trusted logistics partners including Delhivery, Blue Dart, DTDC, and
            India Post. Enter your 6-digit pincode on any product page to check
            estimated delivery dates.
          </p>
        </section>

        <section>
          <h2 className="text-base font-extrabold text-[#282C3F] mb-2">
            2. Dispatch &amp; Delivery Timelines
          </h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong>Dispatch Time:</strong> Orders are packed and handed over
              to the courier within <strong>1–2 business days</strong>.
            </li>
            <li>
              <strong>Metro Cities:</strong> Estimated delivery in{" "}
              <strong>2–4 business days</strong>.
            </li>
            <li>
              <strong>Rest of India:</strong> Estimated delivery in{" "}
              <strong>4–7 business days</strong>.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="text-base font-extrabold text-[#282C3F] mb-2">
            3. Shipping Charges &amp; COD
          </h2>
          <p>
            We offer <strong>FREE shipping</strong> on all orders of{" "}
            <strong>₹999 and above</strong>. Orders below ₹999 carry a flat
            shipping fee of <strong>₹79</strong>. Cash on Delivery (COD) is
            available on eligible pincodes at no extra convenience fee.
          </p>
        </section>

        <section>
          <h2 className="text-base font-extrabold text-[#282C3F] mb-2">
            4. Order Tracking
          </h2>
          <p>
            Once dispatched, you can track every milestone (Order Placed →
            Packed → Shipped → Out for Delivery → Delivered) live inside{" "}
            <strong>My Orders</strong>.
          </p>
        </section>
      </div>
    </div>
  );
}