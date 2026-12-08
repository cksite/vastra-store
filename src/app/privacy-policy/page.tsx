import { STORE_NAME } from "@/lib/utils";

export const metadata = {
  title: `Privacy Policy — ${STORE_NAME}`,
};

export default function PrivacyPolicyPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 lg:px-8 py-12">
      <h1 className="text-2xl sm:text-3xl font-extrabold text-[#282C3F] pb-4 border-b border-gray-200">
        Privacy Policy
      </h1>
      <p className="text-xs text-[#7E818C] mt-3">
        Last updated: December 2026
      </p>

      <div className="mt-8 space-y-6 text-sm text-[#535766] leading-relaxed">
        <section>
          <h2 className="text-base font-extrabold text-[#282C3F] mb-2">
            1. Information We Collect
          </h2>
          <p>
            When you register, place an order, or contact {STORE_NAME}, we
            collect only the information necessary to process your purchases and
            deliver orders across India: your name, email address, mobile
            number, shipping address, pincode, and order history.
          </p>
        </section>

        <section>
          <h2 className="text-base font-extrabold text-[#282C3F] mb-2">
            2. How We Use Your Data
          </h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>To verify orders, deduct inventory, and coordinate doorstep shipping with courier partners.</li>
            <li>To send transactional alerts regarding order confirmations, dispatch updates, and refunds.</li>
            <li>To prevent fraudulent orders and resolve customer support requests.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-base font-extrabold text-[#282C3F] mb-2">
            3. Payment Security
          </h2>
          <p>
            We do not store your credit/debit card numbers, CVV, or UPI PINs on
            our servers. All online transactions are processed over encrypted
            HTTPS connections through PCI-DSS compliant Indian payment gateways.
          </p>
        </section>

        <section>
          <h2 className="text-base font-extrabold text-[#282C3F] mb-2">
            4. Data Sharing &amp; Deletion
          </h2>
          <p>
            We share delivery details solely with the assigned seller and
            courier partner fulfilling your order. We never sell your personal
            data to third-party advertisers. To request account or data
            deletion, write to{" "}
            <strong className="text-[#282C3F]">
              support@{STORE_NAME.toLowerCase()}.in
            </strong>
            .
          </p>
        </section>
      </div>
    </div>
  );
}