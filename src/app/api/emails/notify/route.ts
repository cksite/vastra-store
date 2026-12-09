export const runtime = "nodejs";
import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import {
  sendEmail,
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
      return NextResponse.json({
        ok: true,
        skipped: true,
        reason: "SUPABASE_SERVICE_ROLE_KEY not configured",
      });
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

    // Helper to resolve profile email & seller store name
    const getUserEmail = async (uid?: string | null): Promise<string | null> => {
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

    // 1. ORDER PLACED (Customer confirmation + Seller alert per split order)
    if (event === "order_placed") {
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

      const tasks: Promise<unknown>[] = [];

      for (const order of orders) {
        if (customerEmail) {
          const tpl = buildOrderConfirmationEmail(order, siteUrl);
          tasks.push(sendEmail({ to: customerEmail, ...tpl }));
        }

        const sellerEmail = await getUserEmail(order.seller_id);
        if (sellerEmail) {
          const shopName = await getShopName(order.seller_id);
          const sellerTpl = buildSellerNewOrderEmail(order, shopName, siteUrl);
          tasks.push(sendEmail({ to: sellerEmail, ...sellerTpl }));
        }
      }

      await Promise.allSettled(tasks);
      return NextResponse.json({ ok: true, count: orders.length });
    }

    // 2. ORDER STATUS / TRACKING UPDATED BY SELLER OR ADMIN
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

      const customerEmail = await getUserEmail(order.user_id);
      if (customerEmail) {
        const tpl = buildOrderStatusEmail(order, order.status, siteUrl);
        await sendEmail({ to: customerEmail, ...tpl });
      }
      return NextResponse.json({ ok: true });
    }

    // 3. ORDER CANCELLED BY CUSTOMER
    if (event === "order_cancelled_by_customer") {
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

      const tasks: Promise<unknown>[] = [];
      if (customerEmail) {
        tasks.push(
          sendEmail({
            to: customerEmail,
            ...buildOrderCancelledEmail(order, "customer", siteUrl),
          })
        );
      }
      if (sellerEmail && sellerEmail !== customerEmail) {
        tasks.push(
          sendEmail({
            to: sellerEmail,
            ...buildOrderCancelledEmail(order, "seller", siteUrl),
          })
        );
      }

      await Promise.allSettled(tasks);
      return NextResponse.json({ ok: true });
    }

    // 4. RETURN REQUESTED BY CUSTOMER -> NOTIFY SELLER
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
      if (sellerEmail) {
        await sendEmail({
          to: sellerEmail,
          ...buildReturnRequestedSellerEmail(order, siteUrl),
        });
      }
      return NextResponse.json({ ok: true });
    }

    // 5. RETURN APPROVED / REJECTED / REFUNDED -> NOTIFY CUSTOMER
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
      if (customerEmail && order.return_status && order.return_status !== "None") {
        await sendEmail({
          to: customerEmail,
          ...buildReturnDecisionEmail(
            order,
            order.return_status as ReturnStatus,
            siteUrl
          ),
        });
      }
      return NextResponse.json({ ok: true });
    }

    // 6. SHOPKEEPER APPLICATION APPROVED BY SUPER ADMIN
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
      if (sellerEmail) {
        await sendEmail({
          to: sellerEmail,
          ...buildSellerApprovedEmail(app.owner_name, app.shop_name, siteUrl),
        });
      }
      return NextResponse.json({ ok: true });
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