export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "You must be logged in to delete your account." },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => ({}));
    if (String(body?.confirmation || "").trim().toUpperCase() !== "DELETE") {
      return NextResponse.json(
        { error: 'Please type "DELETE" to confirm permanent account deletion.' },
        { status: 400 }
      );
    }

    const admin = createAdminSupabaseClient();
    if (!admin) {
      return NextResponse.json(
        { error: "Account deletion is temporarily unavailable." },
        { status: 500 }
      );
    }

    const { data: profile } = await admin
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    if (profile?.role === "admin") {
      return NextResponse.json(
        {
          error:
            "Super Admin accounts cannot be self-deleted to prevent locking out the store.",
        },
        { status: 400 }
      );
    }

    const { error: prepErr } = await admin.rpc("prepare_user_deletion", {
      p_user_id: user.id,
    });

    if (prepErr) {
      return NextResponse.json(
        { error: `Could not clear account data: ${prepErr.message}` },
        { status: 500 }
      );
    }

    const { error: deleteErr } = await admin.auth.admin.deleteUser(user.id);
    if (deleteErr) {
      return NextResponse.json(
        { error: `Could not delete account: ${deleteErr.message}` },
        { status: 500 }
      );
    }

    await supabase.auth.signOut();
    revalidatePath("/");
    revalidatePath("/products");

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[Delete Account API] Error:", err);
    return NextResponse.json(
      { error: "Internal error while deleting account." },
      { status: 500 }
    );
  }
}