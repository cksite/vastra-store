import Link from "next/link";

export default function ProductNotFound() {
  return (
    <div className="max-w-lg mx-auto px-4 py-24 text-center">
      <h1 className="text-2xl font-extrabold text-[#282C3F]">
        Product Not Found
      </h1>
      <p className="text-sm text-[#535766] mt-2">
        This item may have been removed or is no longer available in our store.
      </p>
      <Link
        href="/products"
        className="inline-block mt-6 px-6 py-3 bg-[#FF3F6C] hover:bg-[#e6325d] text-white text-xs font-extrabold uppercase tracking-wider rounded-xs"
      >
        Browse All Products
      </Link>
    </div>
  );
}