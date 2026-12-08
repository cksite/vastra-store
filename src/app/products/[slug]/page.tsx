import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { Product, Review } from "@/types";
import { formatINR, STORE_NAME } from "@/lib/utils";
import ProductDetailClient from "@/components/ProductDetailClient";

export const dynamic = "force-dynamic";

interface ProductDetailPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: ProductDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase
    .from("products")
    .select("title, brand, description, price, mrp, discount_percent, images")
    .eq("slug", slug)
    .maybeSingle();

  if (!data) {
    return { title: `Product Not Found — ${STORE_NAME}` };
  }

  const title = `${data.brand} ${data.title} — ${formatINR(data.price)} | ${STORE_NAME}`;
  const description = `${data.discount_percent}% OFF (MRP ${formatINR(
    data.mrp
  )}). ${data.description.slice(0, 140)}`;
  const coverImage = data.images?.[0];

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      images: coverImage ? [{ url: coverImage, width: 800, height: 1067 }] : [],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: coverImage ? [coverImage] : [],
    },
  };
}

export default async function ProductDetailPage({
  params,
}: ProductDetailPageProps) {
  const { slug } = await params;
  const supabase = await createServerSupabaseClient();

  const { data: product } = await supabase
    .from("products")
    .select("*")
    .eq("slug", slug)
    .single();

  if (!product) {
    notFound();
  }

  const typedProduct = product as Product;

  const [{ data: reviews }, { data: similarProducts }] = await Promise.all([
    supabase
      .from("reviews")
      .select("*")
      .eq("product_id", typedProduct.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("products")
      .select("*")
      .eq("category", typedProduct.category)
      .neq("id", typedProduct.id)
      .limit(4),
  ]);

  return (
    <ProductDetailClient
      product={typedProduct}
      initialReviews={(reviews as Review[]) || []}
      similarProducts={(similarProducts as Product[]) || []}
    />
  );
}