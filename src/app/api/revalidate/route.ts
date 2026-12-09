import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const slug = typeof body?.slug === "string" ? body.slug.trim() : "";

    revalidatePath("/");
    revalidatePath("/products");
    if (slug) {
      revalidatePath(`/products/${slug}`);
    } else {
      revalidatePath("/products/[slug]", "page");
    }

    return NextResponse.json({ revalidated: true });
  } catch (err) {
    console.error("[Revalidate] Error:", err);
    return NextResponse.json(
      { error: "Failed to revalidate cache" },
      { status: 500 }
    );
  }
}