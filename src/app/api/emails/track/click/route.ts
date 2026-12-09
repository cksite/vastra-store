export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ALLOWED_EXTERNAL_HOSTS = [
  "delhivery.com",
  "bluedart.com",
  "dtdc.in",
  "indiapost.gov.in",
  "xpressbees.com",
  "shiprocket.in",
  "ecomexpress.in",
  "shadowfax.in",
  "google.com",
];

function isAllowedTarget(targetUrl: string, originHost: string): boolean {
  try {
    const parsed = new URL(targetUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    if (host === originHost.toLowerCase() || host === "localhost") {
      return true;
    }
    return ALLOWED_EXTERNAL_HOSTS.some(
      (allowed) => host === allowed || host.endsWith(`.${allowed}`)
    );
  } catch {
    return false;
  }
}

export async function GET(request: Request) {
  const reqUrl = new URL(request.url);
  const logId = (reqUrl.searchParams.get("id") || "").trim();
  const rawTarget = (reqUrl.searchParams.get("to") || "").trim();

  const fallbackBase = (
    process.env.NEXT_PUBLIC_SITE_URL || reqUrl.origin
  ).replace(/\/+$/, "");
  const allowedOriginHost = new URL(fallbackBase).hostname;

  const safeTarget = isAllowedTarget(rawTarget, allowedOriginHost)
    ? rawTarget
    : `${fallbackBase}/orders`;

  if (UUID_REGEX.test(logId)) {
    const admin = createAdminSupabaseClient();
    if (admin) {
      try {
        await admin.rpc("record_email_click", {
          p_log_id: logId,
          p_url: safeTarget,
        });
      } catch {
        // Non-blocking click tracking
      }
    }
  }

  return NextResponse.redirect(safeTarget, 302);
}