import { NextResponse } from "next/server";
import crypto from "crypto";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!webhookSecret) {
      return NextResponse.json(
        { error: "Server missing RAZORPAY_WEBHOOK_SECRET." },
        { status: 500 }
      );
    }

    const signature = req.headers.get("x-razorpay-signature");
    if (!signature) {
      return NextResponse.json(
        { error: "Missing x-razorpay-signature header." },
        { status: 400 }
      );
    }

    // Must read raw text body for exact HMAC verification
    const rawBody = await req.text();

    const expectedSignature = crypto
      .createHmac("sha256", webhookSecret)
      .update(rawBody)
      .digest("hex");

    const sigBuffer = Buffer.from(signature, "utf8");
    const expectedBuffer = Buffer.from(expectedSignature, "utf8");

    const isValid =
      sigBuffer.length === expectedBuffer.length &&
      crypto.timingSafeEqual(sigBuffer, expectedBuffer);

    if (!isValid) {
      return NextResponse.json(
        { error: "Invalid webhook signature." },
        { status: 400 }
      );
    }

    const payload = JSON.parse(rawBody);
    const event: string = payload.event || "";
    const paymentEntity = payload?.payload?.payment?.entity;
    const orderEntity = payload?.payload?.order?.entity;

    const razorpayOrderId: string | undefined =
      paymentEntity?.order_id || orderEntity?.id;
    const razorpayPaymentId: string | undefined = paymentEntity?.id;

    if (!razorpayOrderId) {
      return NextResponse.json({ ok: true, ignored: true });
    }

    const supabase = createAdminSupabaseClient();
    if (!supabase) {
      return NextResponse.json(
        { error: "Server missing SUPABASE_SERVICE_ROLE_KEY." },
        { status: 500 }
      );
    }
    if (event === "payment.captured" || event === "order.paid") {
      await supabase
        .from("orders")
        .update({
          payment_status: "Paid",
          payment_method: "ONLINE",
          ...(razorpayPaymentId
            ? { razorpay_payment_id: razorpayPaymentId }
            : {}),
        })
        .eq("razorpay_order_id", razorpayOrderId);
    } else if (event === "payment.failed") {
      await supabase
        .from("orders")
        .update({
          payment_status: "Failed",
        })
        .eq("razorpay_order_id", razorpayOrderId)
        .neq("payment_status", "Paid");
    }

    return NextResponse.json({ ok: true, event });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Webhook processing failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}