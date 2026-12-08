import { STORE_NAME } from "@/lib/utils";

export const metadata = {
  title: `Terms & Conditions — ${STORE_NAME}`,
};

export default function TermsPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 lg:px-8 py-12">
      <h1 className="text-2xl sm:text-3xl font-extrabold text-[#282C3F] pb-4 border-b border-gray-200">
        Terms &amp; Conditions
      </h1>
      <p className="text-xs text-[#7E818C] mt-3">
        Last updated: December 2026
      </p>

      <div className="mt-8 space-y-6 text-sm text-[#535766] leading-relaxed">
        <section>
          <h2 className="text-base font-extrabold text-[#282C3F] mb-2">
            1. Marketplace Platform
          </h2>
          <p>
            {STORE_NAME} operates an online fashion marketplace connecting
            customers across India with verified apparel and lifestyle sellers.
            By accessing or placing an order on this website, you agree to be
            bound by these Terms &amp; Conditions.
          </p>
        </section>

        <section>
          <h2 className="text-base font-extrabold text-[#282C3F] mb-2">
            2. Pricing, Taxes &amp; Availability
          </h2>
          <p>
            All prices displayed on {STORE_NAME} are in Indian Rupees (INR / ₹)
            and are inclusive of applicable GST. Product inventory is updated in
            real time; in the rare event an item becomes unavailable after order
            placement, a full refund will be issued to the original payment
            method.
          </p>
        </section>

        <section>
          <h2 className="text-base font-extrabold text-[#282C3F] mb-2">
            3. Order Cancellations
          </h2>
          <p>
            Customers may cancel an order directly from the &ldquo;My
            Orders&rdquo; page anytime before it is marked as{" "}
            <strong>Shipped</strong>. Once dispatched by the seller, an order
            cannot be cancelled, though eligible items may be returned after
            delivery under our Return Policy.
          </p>
        </section>

        <section>
          <h2 className="text-base font-extrabold text-[#282C3F] mb-2">
            4. Seller Responsibilities
          </h2>
          <p>
            Registered shopkeepers listed on {STORE_NAME} warrant that all
            products sold are genuine, accurately described, and dispatched
            within standard handling timelines.
          </p>
        </section>

        <section>
          <h2 className="text-base font-extrabold text-[#282C3F] mb-2">
            5. Governing Law
          </h2>
          <p>
            These terms are governed by the laws of India, including the
            Consumer Protection (E-Commerce) Rules, 2020. Any disputes shall be
            subject to the jurisdiction of courts in Kolkata, West Bengal.
          </p>
        </section>
      </div>
    </div>
  );
}