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
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const admin = createAdminSupabaseClient();
    if (!admin) {
      return NextResponse.json(
        { error: "SUPABASE_SERVICE_ROLE_KEY is not configured on the server." },
        { status: 500 }
      );
    }

    const { data: callerProfile } = await admin
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    if (callerProfile?.role !== "admin") {
      return NextResponse.json(
        { error: "Forbidden: Super Admin access required." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const action = String(body?.action || "");
    const targetUserId = body?.userId ? String(body.userId).trim() : "";
    const rawEmail = body?.email ? String(body.email).trim().toLowerCase() : "";
    const reason = body?.reason
      ? String(body.reason).trim().slice(0, 300)
      : "Banned by store administrator";

    // Helper: block actions on self or another admin
    const checkTargetProtected = async (uid: string) => {
      if (uid === user.id) {
        return "You cannot perform this action on your own Super Admin account.";
      }
      const { data: targetProfile } = await admin
        .from("profiles")
        .select("role, email, is_banned")
        .eq("id", uid)
        .maybeSingle();

      if (targetProfile?.role === "admin") {
        return "Change this user's role to Customer before banning or deleting them.";
      }
      return targetProfile;
    };

    // --------------------------------------------------------
    // 1. BAN USER (or directly ban an email)
    // --------------------------------------------------------
    if (action === "ban") {
      let emailToBan = rawEmail;

      if (targetUserId) {
        const target = await checkTargetProtected(targetUserId);
        if (typeof target === "string") {
          return NextResponse.json({ error: target }, { status: 400 });
        }
        emailToBan = (target?.email || rawEmail).trim().toLowerCase();

        const { error: authErr } = await admin.auth.admin.updateUserById(
          targetUserId,
          { ban_duration: "876000h" }
        );
        if (authErr) {
          return NextResponse.json(
            { error: `Auth ban failed: ${authErr.message}` },
            { status: 500 }
          );
        }

        const { error: profErr } = await admin
          .from("profiles")
          .update({
            is_banned: true,
            banned_reason: reason,
            banned_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq("id", targetUserId);

        if (profErr) {
          return NextResponse.json(
            { error: `Profile update failed: ${profErr.message}` },
            { status: 500 }
          );
        }

        try {
          await admin.rpc("revoke_user_sessions", { p_user_id: targetUserId });
        } catch {
          // Non-fatal; Auth ban_duration + BanGuard still block access
        }
      }

      if (!emailToBan || !emailToBan.includes("@")) {
        return NextResponse.json(
          { error: "Valid email address is required to ban." },
          { status: 400 }
        );
      }

      const { error: banListErr } = await admin.from("banned_emails").upsert(
        {
          email: emailToBan,
          reason,
          banned_by: user.id,
          created_at: new Date().toISOString(),
        },
        { onConflict: "email" }
      );

      if (banListErr) {
        return NextResponse.json(
          { error: `Could not add to ban list: ${banListErr.message}` },
          { status: 500 }
        );
      }

      return NextResponse.json({ ok: true, bannedEmail: emailToBan });
    }

    // --------------------------------------------------------
    // 2. UNBAN USER / EMAIL
    // --------------------------------------------------------
    if (action === "unban") {
      let resolvedUserId = targetUserId;
      let emailToUnban = rawEmail;

      if (resolvedUserId && !emailToUnban) {
        const { data: p } = await admin
          .from("profiles")
          .select("email")
          .eq("id", resolvedUserId)
          .maybeSingle();
        emailToUnban = (p?.email || "").trim().toLowerCase();
      } else if (!resolvedUserId && emailToUnban) {
        const { data: p } = await admin
          .from("profiles")
          .select("id")
          .ilike("email", emailToUnban)
          .maybeSingle();
        resolvedUserId = p?.id || "";
      }

      if (emailToUnban) {
        const { error: delErr } = await admin
          .from("banned_emails")
          .delete()
          .eq("email", emailToUnban);

        if (delErr) {
          return NextResponse.json(
            { error: `Could not remove from ban list: ${delErr.message}` },
            { status: 500 }
          );
        }
      }

      if (resolvedUserId) {
        const { error: authErr } = await admin.auth.admin.updateUserById(
          resolvedUserId,
          { ban_duration: "none" }
        );
        if (authErr) {
          return NextResponse.json(
            { error: `Auth unban failed: ${authErr.message}` },
            { status: 500 }
          );
        }

        const { error: profErr } = await admin
          .from("profiles")
          .update({
            is_banned: false,
            banned_reason: null,
            banned_at: null,
            updated_at: new Date().toISOString(),
          })
          .eq("id", resolvedUserId);

        if (profErr) {
          return NextResponse.json(
            { error: `Profile update failed: ${profErr.message}` },
            { status: 500 }
          );
        }
      }

      return NextResponse.json({ ok: true, unbannedEmail: emailToUnban });
    }

    // --------------------------------------------------------
    // 3. DELETE USER PERMANENTLY (Admin Action)
    // --------------------------------------------------------
    if (action === "delete") {
      if (!targetUserId) {
        return NextResponse.json(
          { error: "Target userId is required." },
          { status: 400 }
        );
      }

      const target = await checkTargetProtected(targetUserId);
      if (typeof target === "string") {
        return NextResponse.json({ error: target }, { status: 400 });
      }

      const keepBanned = Boolean(body?.keepBanned ?? target?.is_banned);
      const targetEmail = (target?.email || rawEmail).trim().toLowerCase();

      if (keepBanned && targetEmail) {
        await admin.from("banned_emails").upsert(
          {
            email: targetEmail,
            reason: "Account deleted while banned",
            banned_by: user.id,
            created_at: new Date().toISOString(),
          },
          { onConflict: "email" }
        );
      }

      const { error: prepErr } = await admin.rpc("prepare_user_deletion", {
        p_user_id: targetUserId,
      });

      if (prepErr) {
        return NextResponse.json(
          { error: `Failed to clean up user data: ${prepErr.message}` },
          { status: 500 }
        );
      }

      const { error: delAuthErr } =
        await admin.auth.admin.deleteUser(targetUserId);

      if (delAuthErr) {
        return NextResponse.json(
          { error: `Could not delete auth user: ${delAuthErr.message}` },
          { status: 500 }
        );
      }

      revalidatePath("/");
      revalidatePath("/products");
      return NextResponse.json({ ok: true, deletedUserId: targetUserId });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err) {
    console.error("[Admin Users API] Error:", err);
    return NextResponse.json(
      { error: "Internal server error while managing user." },
      { status: 500 }
    );
  }
}