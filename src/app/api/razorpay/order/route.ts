import { NextResponse } from "next/server";
import Razorpay from "razorpay";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!keyId || !keySecret) {
      return NextResponse.json(
        { error: "Razorpay keys are not configured on the server." },
        { status: 500 }
      );
    }

    const body = await req.json();
    // Supports either a single orderId or an array of orderIds (for multi-seller carts)
    const orderIds: string[] = Array.isArray(body.orderIds)
      ? body.orderIds
      : body.orderId
        ? [body.orderId]
        : [];

    if (orderIds.length === 0) {
      return NextResponse.json(
        { error: "Missing orderId or orderIds." },
        { status: 400 }
      );
    }

    const supabase = createAdminSupabaseClient();
    if (!supabase) {
      return NextResponse.json(
        { error: "Server missing SUPABASE_SERVICE_ROLE_KEY." },
        { status: 500 }
      );
    }
    const { data: orders, error: fetchError } = await supabase
      .from("orders")
      .select("id, total_amount, payment_status")
      .in("id", orderIds);

    if (fetchError || !orders || orders.length === 0) {
      return NextResponse.json(
        { error: "Order not found." },
        { status: 404 }
      );
    }

    if (orders.some((o) => o.payment_status?.toLowerCase() === "paid")) {
      return NextResponse.json(
        { error: "Order is already paid." },
        { status: 400 }
      );
    }

    const totalInRupees = orders.reduce(
      (sum, o) => sum + Number(o.total_amount || 0),
      0
    );

    if (totalInRupees <= 0) {
      return NextResponse.json(
        { error: "Invalid order total." },
        { status: 400 }
      );
    }

    const razorpay = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    });

    const razorpayOrder = await razorpay.orders.create({
      amount: Math.round(totalInRupees * 100), // INR in paise
      currency: "INR",
      receipt: `vastra_${orderIds[0].slice(0, 12)}`,
      notes: {
        order_ids: orderIds.join(","),
      },
    });

    const { error: updateError } = await supabase
      .from("orders")
      .update({
        razorpay_order_id: razorpayOrder.id,
        payment_method: "ONLINE",
        payment_status: "Pending",
      })
      .in("id", orderIds);

    if (updateError) {
      return NextResponse.json(
        { error: `Failed to link Razorpay order: ${updateError.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({
      razorpayOrderId: razorpayOrder.id,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency,
      keyId,
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to create Razorpay order.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}