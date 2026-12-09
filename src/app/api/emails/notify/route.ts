export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import {
  sendEmail,
  getEmailProviderConfig,
  buildOrderConfirmationEmail,
  buildSellerNewOrderEmail,
  buildOrderStatusEmail,
  buildOrderCancelledEmail,
  buildReturnRequestedSellerEmail,
  buildReturnDecisionEmail,
  buildSellerApprovedEmail,
} from "@/lib/email";
import { Order, ReturnStatus } from "@/types";
import { STORE_NAME } from "@/lib/utils";

export async function GET(request: Request) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Login required" }, { status: 401 });
  }

  const admin = createAdminSupabaseClient();
  const config = getEmailProviderConfig();

  if (!admin) {
    return NextResponse.json({
      ok: false,
      serviceRoleKeySet: false,
      ...config,
      fix: "Add SUPABASE_SERVICE_ROLE_KEY in Vercel Environment Variables and Redeploy.",
    });
  }

  const { data: callerProfile } = await admin
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (callerProfile?.role !== "admin") {
    return NextResponse.json({ error: "Admin only" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const runTest = searchParams.get("test") === "1";
  const targetEmail = (searchParams.get("to") || user.email || "").trim();
  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;

  if (!runTest) {
    return NextResponse.json({
      ok: true,
      serviceRoleKeySet: true,
      ...config,
      hint: "Add ?test=1 (or ?test=1&to=anyemail@gmail.com) to send a tracked test email.",
    });
  }

  const result = await sendEmail({
    to: targetEmail,
    subject: `${STORE_NAME} Email Test — Open & Click Tracking Check`,
    html: `<!DOCTYPE html><html><body style="font-family:sans-serif;padding:20px;color:#282C3F;">
      <h2 style="color:#FF3F6C;">${STORE_NAME} Tracked Email Test</h2>
      <p>Active provider: <strong>${config.activeProvider.toUpperCase()}</strong></p>
      <p>Delivered to: <strong>${targetEmail}</strong> at ${new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST</p>
      <p style="margin-top:20px;">
        <a href="${siteUrl}/orders" style="display:inline-block;background:#FF3F6C;color:#fff;padding:10px 20px;text-decoration:none;font-weight:700;border-radius:3px;">
          Click Here to Test Click Tracking
        </a>
      </p>
    </body></html>`,
    meta: {
      eventType: "admin_test",
      siteUrl,
    },
  });

  return NextResponse.json({
    serviceRoleKeySet: true,
    ...config,
    testResult: result,
  });
}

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
      console.error("[Email Notify] Missing SUPABASE_SERVICE_ROLE_KEY");
      return NextResponse.json(
        {
          ok: false,
          skipped: true,
          reason: "SUPABASE_SERVICE_ROLE_KEY not configured",
        },
        { status: 500 }
      );
    }

    const body = await request.json();
    const event = body?.event as string;
    const siteUrl =
      process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;

    const { data: callerProfile } = await admin
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    const isAdmin = callerProfile?.role === "admin";

    const getUserEmail = async (
      uid?: string | null
    ): Promise<string | null> => {
      if (!uid) return null;
      const { data } = await admin
        .from("profiles")
        .select("email")
        .eq("id", uid)
        .maybeSingle();
      return data?.email || null;
    };

    const getShopName = async (sellerId?: string | null): Promise<string> => {
      if (!sellerId) return STORE_NAME;
      const { data } = await admin
        .from("seller_stores")
        .select("shop_name")
        .eq("seller_id", sellerId)
        .maybeSingle();
      return data?.shop_name || STORE_NAME;
    };

    // 1. ORDER PLACED
    if (event === "order_placed") {
      revalidatePath("/");
      revalidatePath("/products");
      revalidatePath("/products/[slug]", "page");

      const orderNumbers: string[] = Array.isArray(body.orderNumbers)
        ? body.orderNumbers
        : [];
      if (orderNumbers.length === 0) {
        return NextResponse.json({ ok: true, skipped: true });
      }

      const { data: ordersData } = await admin
        .from("orders")
        .select("*, order_items(*)")
        .in("order_number", orderNumbers)
        .eq("user_id", user.id);

      const orders = (ordersData as Order[]) || [];
      const customerEmail = user.email || (await getUserEmail(user.id));

      const results = [];
      for (const order of orders) {
        if (customerEmail) {
          const tpl = buildOrderConfirmationEmail(order, siteUrl);
          results.push(
            await sendEmail({
              to: customerEmail,
              ...tpl,
              meta: {
                eventType: "order_placed_customer",
                orderNumber: order.order_number,
                siteUrl,
              },
            })
          );
        }

        const sellerEmail = await getUserEmail(order.seller_id);
        if (sellerEmail) {
          const shopName = await getShopName(order.seller_id);
          const sellerTpl = buildSellerNewOrderEmail(order, shopName, siteUrl);
          results.push(
            await sendEmail({
              to: sellerEmail,
              ...sellerTpl,
              meta: {
                eventType: "order_placed_seller",
                orderNumber: order.order_number,
                siteUrl,
              },
            })
          );
        }
      }

      const failed = results.filter((r) => !r.sent);
      if (failed.length > 0) {
        console.error("[Email Notify] order_placed failures:", failed);
      }

      return NextResponse.json({
        ok: failed.length === 0,
        sentCount: results.length - failed.length,
        failedCount: failed.length,
        results,
      });
    }

    // 2. ORDER STATUS / TRACKING UPDATED
    if (event === "order_status_updated") {
      const orderId = String(body.orderId || "");
      const { data: orderData } = await admin
        .from("orders")
        .select("*, order_items(*)")
        .eq("id", orderId)
        .maybeSingle();

      if (!orderData) {
        return NextResponse.json({ error: "Order not found" }, { status: 404 });
      }

      const order = orderData as Order;
      if (!isAdmin && order.seller_id !== user.id) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }

      if (order.status === "Cancelled") {
        revalidatePath("/");
        revalidatePath("/products");
        revalidatePath("/products/[slug]", "page");
      }

      const customerEmail = await getUserEmail(order.user_id);
      if (!customerEmail) {
        return NextResponse.json({ ok: false, error: "Customer email missing" });
      }

      const tpl = buildOrderStatusEmail(order, order.status, siteUrl);
      const res = await sendEmail({
        to: customerEmail,
        ...tpl,
        meta: {
          eventType: "order_status_updated",
          orderNumber: order.order_number,
          siteUrl,
        },
      });
      return NextResponse.json({ ok: res.sent, result: res });
    }

    // 3. ORDER CANCELLED BY CUSTOMER
    if (event === "order_cancelled_by_customer") {
      revalidatePath("/");
      revalidatePath("/products");
      revalidatePath("/products/[slug]", "page");

      const orderId = String(body.orderId || "");
      const { data: orderData } = await admin
        .from("orders")
        .select("*, order_items(*)")
        .eq("id", orderId)
        .eq("user_id", user.id)
        .maybeSingle();

      if (!orderData) {
        return NextResponse.json({ error: "Order not found" }, { status: 404 });
      }

      const order = orderData as Order;
      const customerEmail = user.email || (await getUserEmail(order.user_id));
      const sellerEmail = await getUserEmail(order.seller_id);

      const results = [];
      if (customerEmail) {
        results.push(
          await sendEmail({
            to: customerEmail,
            ...buildOrderCancelledEmail(order, "customer", siteUrl),
            meta: {
              eventType: "order_cancelled_customer",
              orderNumber: order.order_number,
              siteUrl,
            },
          })
        );
      }
      if (sellerEmail && sellerEmail !== customerEmail) {
        results.push(
          await sendEmail({
            to: sellerEmail,
            ...buildOrderCancelledEmail(order, "seller", siteUrl),
            meta: {
              eventType: "order_cancelled_seller",
              orderNumber: order.order_number,
              siteUrl,
            },
          })
        );
      }

      return NextResponse.json({
        ok: results.every((r) => r.sent),
        results,
      });
    }

    // 4. RETURN REQUESTED
    if (event === "return_requested") {
      const orderId = String(body.orderId || "");
      const { data: orderData } = await admin
        .from("orders")
        .select("*, order_items(*)")
        .eq("id", orderId)
        .eq("user_id", user.id)
        .maybeSingle();

      if (!orderData) {
        return NextResponse.json({ error: "Order not found" }, { status: 404 });
      }

      const order = orderData as Order;
      const sellerEmail = await getUserEmail(order.seller_id);
      if (!sellerEmail) {
        return NextResponse.json({ ok: true, skipped: true });
      }

      const res = await sendEmail({
        to: sellerEmail,
        ...buildReturnRequestedSellerEmail(order, siteUrl),
        meta: {
          eventType: "return_requested",
          orderNumber: order.order_number,
          siteUrl,
        },
      });
      return NextResponse.json({ ok: res.sent, result: res });
    }

    // 5. RETURN DECISION
    if (event === "return_status_updated") {
      const orderId = String(body.orderId || "");
      const { data: orderData } = await admin
        .from("orders")
        .select("*, order_items(*)")
        .eq("id", orderId)
        .maybeSingle();

      if (!orderData) {
        return NextResponse.json({ error: "Order not found" }, { status: 404 });
      }

      const order = orderData as Order;
      if (!isAdmin && order.seller_id !== user.id) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }

      const customerEmail = await getUserEmail(order.user_id);
      if (
        customerEmail &&
        order.return_status &&
        order.return_status !== "None"
      ) {
        const res = await sendEmail({
          to: customerEmail,
          ...buildReturnDecisionEmail(
            order,
            order.return_status as ReturnStatus,
            siteUrl
          ),
          meta: {
            eventType: "return_status_updated",
            orderNumber: order.order_number,
            siteUrl,
          },
        });
        return NextResponse.json({ ok: res.sent, result: res });
      }
      return NextResponse.json({ ok: true, skipped: true });
    }

    // 6. SHOPKEEPER APPROVED
    if (event === "seller_approved") {
      if (!isAdmin) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }

      const appId = String(body.applicationId || "");
      const { data: app } = await admin
        .from("seller_applications")
        .select("*")
        .eq("id", appId)
        .maybeSingle();

      if (!app) {
        return NextResponse.json(
          { error: "Application not found" },
          { status: 404 }
        );
      }

      const sellerEmail = await getUserEmail(app.user_id);
      if (!sellerEmail) {
        return NextResponse.json({ ok: true, skipped: true });
      }

      const res = await sendEmail({
        to: sellerEmail,
        ...buildSellerApprovedEmail(app.owner_name, app.shop_name, siteUrl),
        meta: {
          eventType: "seller_approved",
          siteUrl,
        },
      });
      return NextResponse.json({ ok: res.sent, result: res });
    }

    return NextResponse.json({ error: "Unknown event" }, { status: 400 });
  } catch (err) {
    console.error("[Email Notify Route] Error:", err);
    return NextResponse.json(
      { error: "Internal email notification error" },
      { status: 500 }
    );
  }
}