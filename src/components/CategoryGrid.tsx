import Link from "next/link";
import Image from "next/image";

const CATEGORIES = [
  {
    name: "Men",
    offer: "40–60% OFF",
    href: "/products?category=Men",
    image:
      "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=800&q=80",
  },
  {
    name: "Women",
    offer: "UP TO 55% OFF",
    href: "/products?category=Women",
    image:
      "https://images.unsplash.com/photo-1515372039744-b8f02a3ae446?auto=format&fit=crop&w=800&q=80",
  },
  {
    name: "Ethnic",
    offer: "50–65% OFF",
    href: "/products?category=Ethnic",
    image:
      "https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=800&q=80",
  },
  {
    name: "Kids",
    offer: "MIN 45% OFF",
    href: "/products?category=Kids",
    image:
      "https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?auto=format&fit=crop&w=800&q=80",
  },
  {
    name: "Footwear",
    offer: "35–50% OFF",
    href: "/products?category=Footwear",
    image:
      "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=800&q=80",
  },
  {
    name: "Accessories",
    offer: "FLAT 40% OFF",
    href: "/products?category=Accessories",
    image:
      "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=80",
  },
];

export default function CategoryGrid() {
  return (
    <section className="max-w-[1360px] mx-auto px-4 lg:px-8 mt-14">
      <div className="mb-6">
        <h2 className="text-xl sm:text-2xl font-extrabold uppercase tracking-wider text-[#282C3F]">
          Shop by Category
        </h2>
        <p className="text-xs sm:text-sm text-[#535766] mt-1">
          Curated collections tailored for every style &amp; occasion
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {CATEGORIES.map((cat) => (
          <Link
            key={cat.name}
            href={cat.href}
            className="group relative rounded-sm overflow-hidden bg-[#F5F5F6] aspect-[3/4] shadow-xs hover:shadow-xl transition-all duration-300"
          >
            <Image
              src={cat.image}
              alt={cat.name}
              fill
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 16vw"
              className="object-cover group-hover:scale-108 transition-transform duration-500"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#282C3F]/90 via-[#282C3F]/20 to-transparent" />
            <div className="absolute bottom-0 inset-x-0 p-3.5 text-center text-white">
              <p className="text-base font-extrabold uppercase tracking-wide">
                {cat.name}
              </p>
              <p className="text-[11px] font-bold text-[#FFD1DC] tracking-wider mt-0.5">
                {cat.offer}
              </p>
              <span className="inline-block mt-2 text-[10px] font-bold uppercase tracking-widest border-b border-white/70 pb-0.5 group-hover:border-[#FF3F6C] group-hover:text-[#FF3F6C] transition-colors">
                Shop Now
              </span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}