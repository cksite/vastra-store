import Link from "next/link";
import { ShieldCheck, RotateCcw, Truck } from "lucide-react";
import { STORE_NAME } from "@/lib/utils";

export default function Footer() {
  return (
    <footer className="bg-[#FAFBFC] border-t border-gray-200 mt-16 text-[#696E79]">
      <div className="max-w-[1360px] mx-auto px-4 lg:px-8 py-12">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
          {/* Column 1 */}
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#282C3F] mb-4">
              Online Shopping
            </h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link href="/products?category=Men" className="hover:text-[#282C3F]">
                  Men
                </Link>
              </li>
              <li>
                <Link href="/products?category=Women" className="hover:text-[#282C3F]">
                  Women
                </Link>
              </li>
              <li>
                <Link href="/products?category=Kids" className="hover:text-[#282C3F]">
                  Kids
                </Link>
              </li>
              <li>
                <Link href="/products?category=Ethnic" className="hover:text-[#282C3F]">
                  Ethnic Wear
                </Link>
              </li>
              <li>
                <Link href="/products?category=Footwear" className="hover:text-[#282C3F]">
                  Footwear
                </Link>
              </li>
              <li>
                <Link href="/products?category=Accessories" className="hover:text-[#282C3F]">
                  Accessories
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 2 */}
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#282C3F] mb-4">
              Customer &amp; Seller
            </h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link
                  href="/sell"
                  className="font-bold text-[#FF3F6C] hover:underline"
                >
                  Sell on {STORE_NAME}
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-[#282C3F]">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link href="/orders" className="hover:text-[#282C3F]">
                  Track Orders
                </Link>
              </li>
              <li>
                <Link href="/account" className="hover:text-[#282C3F]">
                  My Account &amp; Privacy
                </Link>
              </li>
              <li>
                <Link href="/shipping-policy" className="hover:text-[#282C3F]">
                  Shipping Policy
                </Link>
              </li>
              <li>
                <Link href="/refund-policy" className="hover:text-[#282C3F]">
                  Cancellation &amp; Returns
                </Link>
              </li>
              <li>
                <Link href="/privacy-policy" className="hover:text-[#282C3F]">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-[#282C3F]">
                  Terms &amp; Conditions
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Trust Promises */}
          <div className="col-span-2 space-y-5">
            <div className="flex items-start gap-3.5">
              <div className="p-2.5 rounded-full bg-white border border-gray-200 text-[#282C3F] shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <p className="text-sm leading-relaxed">
                <strong className="text-[#282C3F]">100% ORIGINAL</strong>{" "}
                guarantee for all products sold at {STORE_NAME}.
              </p>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="p-2.5 rounded-full bg-white border border-gray-200 text-[#282C3F] shrink-0">
                <RotateCcw className="w-5 h-5" />
              </div>
              <p className="text-sm leading-relaxed">
                <strong className="text-[#282C3F]">Return within 14 days</strong>{" "}
                of receiving your order with hassle-free doorstep pickup.
              </p>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="p-2.5 rounded-full bg-white border border-gray-200 text-[#282C3F] shrink-0">
                <Truck className="w-5 h-5" />
              </div>
              <p className="text-sm leading-relaxed">
                <strong className="text-[#282C3F]">Pan-India Delivery</strong>{" "}
                with Free Shipping on orders above ₹999 &amp; Cash on Delivery.
              </p>
            </div>
          </div>
        </div>

        <div className="border-t border-gray-200 mt-10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <p>
            In case of any concern,{" "}
            <Link
              href="/contact"
              className="font-bold text-[#526CD0] hover:underline"
            >
              Contact Us
            </Link>{" "}
            — support@{STORE_NAME.toLowerCase()}.in
          </p>
          <p>
            © {new Date().getFullYear()} {STORE_NAME} Fashion India. All rights
            reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}