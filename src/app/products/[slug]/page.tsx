import { notFound } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { Product, Review } from "@/types";
import ProductDetailClient from "@/components/ProductDetailClient";

export const dynamic = "force-dynamic";

interface ProductDetailPageProps {
  params: Promise<{ slug: string }>;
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