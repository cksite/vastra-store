export const STORE_NAME = process.env.NEXT_PUBLIC_STORE_NAME || "Vastra";

export function formatINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatRatingCount(count: number): string {
  if (count >= 1000) {
    return `${(count / 1000).toFixed(1)}k`;
  }
  return count.toString();
}

export interface MegaMenuColumn {
  heading: string;
  links: { label: string; href: string }[];
}

export interface MegaMenuCategory {
  name: string;
  href: string;
  accentColor: string;
  columns: MegaMenuColumn[];
}

export const MEGA_MENU_CATEGORIES: MegaMenuCategory[] = [
  {
    name: "Men",
    href: "/products?category=Men",
    accentColor: "#EE5F73",
    columns: [
      {
        heading: "Topwear",
        links: [
          { label: "T-Shirts", href: "/products?category=Men&sub=T-Shirts" },
          { label: "Casual Shirts", href: "/products?category=Men&sub=Shirts" },
          { label: "Sweatshirts", href: "/products?category=Men&sub=Sweatshirts" },
          { label: "Jackets", href: "/products?category=Men&sub=Jackets" },
        ],
      },
      {
        heading: "Bottomwear & Brands",
        links: [
          { label: "Jeans", href: "/products?category=Men&sub=Jeans" },
          { label: "Roadster", href: "/products?brand=Roadster" },
          { label: "Levis", href: "/products?brand=Levis" },
          { label: "WROGN", href: "/products?brand=WROGN" },
        ],
      },
    ],
  },
  {
    name: "Women",
    href: "/products?category=Women",
    accentColor: "#FB56C1",
    columns: [
      {
        heading: "Western Wear",
        links: [
          { label: "Dresses", href: "/products?category=Women&sub=Dresses" },
          { label: "Jeans", href: "/products?category=Women&sub=Jeans" },
          { label: "Sweaters & Knits", href: "/products?category=Women&sub=Sweaters" },
          { label: "All Women's", href: "/products?category=Women" },
        ],
      },
      {
        heading: "Top Brands",
        links: [
          { label: "MANGO", href: "/products?brand=MANGO" },
          { label: "H&M", href: "/products?brand=H%26M" },
          { label: "Vero Moda", href: "/products?brand=Vero+Moda" },
          { label: "ONLY", href: "/products?brand=ONLY" },
        ],
      },
    ],
  },
  {
    name: "Kids",
    href: "/products?category=Kids",
    accentColor: "#F26A10",
    columns: [
      {
        heading: "Shop by Kids",
        links: [
          { label: "Boys Clothing Sets", href: "/products?category=Kids&gender=Boys" },
          { label: "Girls Party Dresses", href: "/products?category=Kids&gender=Girls" },
          { label: "All Kids Wear", href: "/products?category=Kids" },
        ],
      },
      {
        heading: "Featured Brands",
        links: [
          { label: "Max Kids", href: "/products?brand=Max+Kids" },
          { label: "Hopscotch", href: "/products?brand=Hopscotch" },
        ],
      },
    ],
  },
  {
    name: "Ethnic",
    href: "/products?category=Ethnic",
    accentColor: "#FF3F6C",
    columns: [
      {
        heading: "Indian & Festive",
        links: [
          { label: "Kurta Sets", href: "/products?category=Ethnic&sub=Kurta+Sets" },
          { label: "Banarasi Sarees", href: "/products?category=Ethnic&sub=Sarees" },
          { label: "All Ethnic Wear", href: "/products?category=Ethnic" },
        ],
      },
      {
        heading: "Top Ethnic Brands",
        links: [
          { label: "Biba", href: "/products?brand=Biba" },
          { label: "Anouk", href: "/products?brand=Anouk" },
        ],
      },
    ],
  },
  {
    name: "Footwear",
    href: "/products?category=Footwear",
    accentColor: "#0DB7AF",
    columns: [
      {
        heading: "Footwear Styles",
        links: [
          { label: "Sports Shoes", href: "/products?category=Footwear&sub=Sports+Shoes" },
          { label: "Casual Sneakers", href: "/products?category=Footwear&sub=Casual+Shoes" },
          { label: "All Footwear", href: "/products?category=Footwear" },
        ],
      },
      {
        heading: "Sneaker Brands",
        links: [
          { label: "Nike", href: "/products?brand=Nike" },
          { label: "Puma", href: "/products?brand=Puma" },
        ],
      },
    ],
  },
  {
    name: "Accessories",
    href: "/products?category=Accessories",
    accentColor: "#F2C210",
    columns: [
      {
        heading: "Style Essentials",
        links: [
          { label: "Watches", href: "/products?category=Accessories&sub=Watches" },
          { label: "All Accessories", href: "/products?category=Accessories" },
        ],
      },
      {
        heading: "Featured",
        links: [{ label: "Fossil", href: "/products?brand=Fossil" }],
      },
    ],
  },
];