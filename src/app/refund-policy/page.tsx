import { STORE_NAME } from "@/lib/utils";

export const metadata = {
  title: `Return, Cancellation & Refund Policy — ${STORE_NAME}`,
};

export default function RefundPolicyPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 lg:px-8 py-12">
      <h1 className="text-2xl sm:text-3xl font-extrabold text-[#282C3F] pb-4 border-b border-gray-200">
        Return, Cancellation &amp; Refund Policy
      </h1>
      <p className="text-xs text-[#7E818C] mt-3">
        Last updated: December 2026
      </p>

      <div className="mt-8 space-y-6 text-sm text-[#535766] leading-relaxed">
        <section>
          <h2 className="text-base font-extrabold text-[#282C3F] mb-2">
            1. 14-Day Easy Returns &amp; Exchanges
          </h2>
          <p>
            You may request a return or size exchange within{" "}
            <strong>14 days</strong> of order delivery provided the garment is
            unused, unwashed, and returned with all original brand tags and
            packaging intact.
          </p>
        </section>

        <section>
          <h2 className="text-base font-extrabold text-[#282C3F] mb-2">
            2. Order Cancellations
          </h2>
          <p>
            Orders can be cancelled instantly from <strong>My Orders</strong>{" "}
            while the status is <em>Order Placed</em> or <em>Packed</em>.
            Prepaid cancelled orders are refunded automatically to the original
            source.
          </p>
        </section>

        <section>
          <h2 className="text-base font-extrabold text-[#282C3F] mb-2">
            3. Refund Timelines
          </h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong>Prepaid Orders (UPI / Cards / NetBanking):</strong>{" "}
              Refunded to your original payment method within{" "}
              <strong>5–7 business days</strong> after quality check of the
              returned item.
            </li>
            <li>
              <strong>Cash on Delivery (COD) Orders:</strong> Refunded directly
              to your verified UPI ID or Bank Account within{" "}
              <strong>3–5 business days</strong> after pickup completion.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="text-base font-extrabold text-[#282C3F] mb-2">
            4. Damaged or Wrong Item Received
          </h2>
          <p>
            If you receive a defective, damaged, or incorrect item, contact{" "}
            <strong className="text-[#282C3F]">
              support@{STORE_NAME.toLowerCase()}.in
            </strong>{" "}
            within 48 hours of delivery with your Order ID and product photos
            for a priority free replacement or full refund.
          </p>
        </section>
      </div>
    </div>
  );
}