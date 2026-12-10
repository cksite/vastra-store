export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email";
import { STORE_NAME } from "@/lib/utils";

function escapeHtml(val: string): string {
  return val
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function GET() {
  return NextResponse.json({ ok: true, route: "/api/contact" });
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));

    const name = String(body?.name || "").trim().slice(0, 120);
    const email = String(body?.email || "").trim().toLowerCase().slice(0, 160);
    const orderNumber = String(body?.orderNumber || "").trim().slice(0, 60);
    const subject = String(body?.subject || "General Inquiry")
      .trim()
      .slice(0, 150);
    const message = String(body?.message || "").trim().slice(0, 2500);

    if (name.length < 2) {
      return NextResponse.json(
        { error: "Please enter your full name." },
        { status: 400 }
      );
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }
    if (message.length < 10) {
      return NextResponse.json(
        { error: "Please write at least 10 characters in your message." },
        { status: 400 }
      );
    }

    const admin = createAdminSupabaseClient();
    if (!admin) {
      return NextResponse.json(
        { error: "Server missing SUPABASE_SERVICE_ROLE_KEY." },
        { status: 500 }
      );
    }

    const { data: savedRow, error: insertError } = await admin
      .from("contact_messages")
      .insert({
        name,
        email,
        order_number: orderNumber || null,
        subject,
        message,
        status: "open",
      })
      .select("id")
      .single();

    if (insertError) {
      console.error("[Contact API] Insert error:", insertError);
      return NextResponse.json(
        { error: `DB error (${insertError.code || "ERR"}): ${insertError.message}` },
        { status: 500 }
      );
    }

    const supportInbox =
      process.env.GMAIL_USER?.trim() || "vastrastore.india@gmail.com";
    const siteUrl =
      process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;

    const emailHtml = `<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:24px 12px;background:#F5F5F6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#282C3F;">
  <table role="presentation" width="600" align="center" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#FFFFFF;border:1px solid #E5E7EB;border-radius:4px;overflow:hidden;">
    <tr>
      <td style="background:#282C3F;padding:18px 24px;border-bottom:4px solid #FF3F6C;color:#FFFFFF;font-size:18px;font-weight:800;letter-spacing:1.5px;text-transform:uppercase;">
        ${escapeHtml(STORE_NAME)} — New Support Inquiry
      </td>
    </tr>
    <tr>
      <td style="padding:24px;font-size:14px;line-height:1.6;">
        <p style="margin:0 0 12px;font-size:12px;font-weight:800;text-transform:uppercase;color:#FF3F6C;">
          Customer Contact Form Submission
        </p>
        <div style="background:#FAFBFC;border:1px solid #E5E7EB;padding:14px;border-radius:3px;font-size:13px;margin-bottom:16px;">
          <strong>From:</strong> ${escapeHtml(name)} (${escapeHtml(email)})<br/>
          <strong>Topic:</strong> ${escapeHtml(subject)}<br/>
          ${orderNumber ? `<strong>Order ID:</strong> ${escapeHtml(orderNumber)}<br/>` : ""}
        </div>
        <p style="margin:0 0 6px;font-size:12px;font-weight:800;text-transform:uppercase;color:#7E818C;">Message</p>
        <div style="background:#FFFFFF;border:1px solid #E5E7EB;padding:14px;border-radius:3px;white-space:pre-wrap;font-size:14px;color:#282C3F;">${escapeHtml(message)}</div>
        <div style="margin-top:20px;text-align:center;">
          <a href="${escapeHtml(siteUrl)}/admin" style="display:inline-block;background:#282C3F;color:#FFFFFF;text-decoration:none;font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:1px;padding:11px 22px;border-radius:3px;">
            Open Admin Messages
          </a>
        </div>
      </td>
    </tr>
  </table>
</body>
</html>`;

    await sendEmail({
      to: supportInbox,
      subject: `[Support] ${subject} — from ${name}`,
      html: emailHtml,
      replyTo: email,
      meta: {
        eventType: "contact_inquiry",
        orderNumber: orderNumber || null,
        siteUrl,
      },
    });

    return NextResponse.json({ ok: true, id: savedRow.id });
  } catch (err) {
    console.error("[Contact API] Error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Unexpected server error while sending message.",
      },
      { status: 500 }
    );
  }
}