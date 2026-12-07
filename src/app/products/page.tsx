import { createServerSupabaseClient } from "@/lib/supabase/server";
import { Product } from "@/types";
import ProductListingClient from "@/components/ProductListingClient";

export const dynamic = "force-dynamic";

interface ProductsPageProps {
  searchParams: Promise<{
    category?: string;
    sub?: string;
    gender?: string;
    brand?: string;
    q?: string;
    sort?: string;
  }>;
}

export default async function ProductsPage({
  searchParams,
}: ProductsPageProps) {
  const params = await searchParams;
  const supabase = await createServerSupabaseClient();

  const { data } = await supabase
    .from("products")
    .select("*")
    .order("created_at", { ascending: false });

  const products = (data as Product[]) || [];

  return (
    <ProductListingClient
      initialProducts={products}
      initialParams={{
        category: params.category || "",
        sub: params.sub || "",
        gender: params.gender || "",
        brand: params.brand || "",
        q: params.q || "",
        sort: params.sort || "recommended",
      }}
    />
  );
}