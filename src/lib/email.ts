import crypto from "crypto";
import nodemailer from "nodemailer";
import { Order, OrderStatus, ReturnStatus } from "@/types";
import { formatINR, STORE_NAME } from "@/lib/utils";
import { getTrackingUrl } from "@/lib/documents";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

interface SendEmailParams {
  to: string | string[];
  subject: string;
  html: string;
  replyTo?: string;
  meta?: {
    eventType: string;
    orderNumber?: string | null;
    siteUrl?: string;
  };
}

export function getEmailProviderConfig() {
  const gmailUser = process.env.GMAIL_USER?.trim() || "";
  const gmailPass = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, "") || "";
  const resendKey = process.env.RESEND_API_KEY?.trim() || "";
  const emailFrom =
    process.env.EMAIL_FROM?.trim() || `${STORE_NAME} <onboarding@resend.dev>`;

  const activeProvider: "gmail" | "resend" | "none" =
    gmailUser && gmailPass ? "gmail" : resendKey ? "resend" : "none";

  return {
    activeProvider,
    gmailUserSet: Boolean(gmailUser),
    gmailPassSet: Boolean(gmailPass),
    gmailSender: gmailUser || null,
    resendKeySet: Boolean(resendKey),
    resendFrom: emailFrom,
  };
}

function injectEmailTracking(
  html: string,
  logId: string,
  siteUrl: string
): string {
  const base = siteUrl.replace(/\/+$/, "");

  // Rewrite <a href="http(s)://..."> links through our safe click tracker
  const withClickTracking = html.replace(
    /(<a\b[^>]*?\bhref=")((https?:\/\/)[^"]+)(")/gi,
    (_match, prefix: string, rawUrl: string, _proto: string, suffix: string) => {
      if (rawUrl.includes("/api/emails/track/")) {
        return `${prefix}${rawUrl}${suffix}`;
      }
      const cleanUrl = rawUrl.replace(/&amp;/g, "&");
      const trackedUrl = `${base}/api/emails/track/click?id=${encodeURIComponent(
        logId
      )}&to=${encodeURIComponent(cleanUrl)}`;
      return `${prefix}${trackedUrl}${suffix}`;
    }
  );

  // Append 1x1 transparent open-tracking pixel
  const pixelTag = `<img src="${base}/api/emails/track/open?id=${encodeURIComponent(
    logId
  )}" width="1" height="1" alt="" style="display:block;width:1px;height:1px;border:0;opacity:0;" />`;

  if (withClickTracking.includes("</body>")) {
    return withClickTracking.replace("</body>", `${pixelTag}</body>`);
  }
  return `${withClickTracking}${pixelTag}`;
}

// async function saveEmailLog(entry: {
//   id: string;
//   event_type: string;
//   order_number: string | null;
//   recipient_email: string;
//   subject: string;
//   provider: string;
//   status: "sent" | "failed";
//   error_message: string | null;
// }) {
//   const admin = createAdminSupabaseClient();
//   if (!admin) return;
//   await admin.from("email_logs").insert(entry).catch((err) => {
//     console.warn("[Email] Could not write email_logs row:", err);
//   });
// }

async function saveEmailLog(entry: {
  id: string;
  event_type: string;
  order_number: string | null;
  recipient_email: string;
  subject: string;
  provider: string;
  status: "sent" | "failed";
  error_message: string | null;
}) {
  const admin = createAdminSupabaseClient();
  if (!admin) return;
  try {
    const { error } = await admin.from("email_logs").insert(entry);
    if (error) {
      console.warn("[Email] Could not write email_logs row:", error.message);
    }
  } catch (err) {
    console.warn("[Email] Could not write email_logs row:", err);
  }
}

export async function sendEmail({
  to,
  subject,
  html,
  replyTo,
  meta,
}: SendEmailParams): Promise<{
  sent: boolean;
  provider: "gmail" | "resend" | "none";
  to: string[];
  logId?: string;
  error?: string;
}> {
  const recipients = Array.isArray(to) ? to : [to];
  const logId = crypto.randomUUID();

  const trackingBase = (
    meta?.siteUrl ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    ""
  ).trim();
  const finalHtml = trackingBase
    ? injectEmailTracking(html, logId, trackingBase)
    : html;

  const gmailUser = process.env.GMAIL_USER?.trim();
  const gmailPass = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, "");

  let sent = false;
  let provider: "gmail" | "resend" | "none" = "none";
  let errorMsg: string | undefined;

  // Option A: Gmail SMTP over explicit SSL port 465
  if (gmailUser && gmailPass) {
    provider = "gmail";
    try {
      const transporter = nodemailer.createTransport({
        host: "smtp.gmail.com",
        port: 465,
        secure: true,
        auth: {
          user: gmailUser,
          pass: gmailPass,
        },
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 15000,
      });

      await transporter.sendMail({
        from: `${STORE_NAME} <${gmailUser}>`,
        to: recipients.join(", "),
        subject,
        html: finalHtml,
        ...(replyTo ? { replyTo } : {}),
      });

      sent = true;
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : "Gmail SMTP send failed";
      console.error("[Email] Gmail SMTP error:", errorMsg);
    }
  } else {
    // Option B: Resend API fallback
    const apiKey = process.env.RESEND_API_KEY?.trim();
    if (!apiKey) {
      errorMsg =
        "Neither GMAIL_USER/GMAIL_APP_PASSWORD nor RESEND_API_KEY is set.";
    } else {
      provider = "resend";
      const from =
        process.env.EMAIL_FROM?.trim() || `${STORE_NAME} <onboarding@resend.dev>`;

      try {
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from,
            to: recipients,
            subject,
            html: finalHtml,
            ...(replyTo ? { reply_to: replyTo } : {}),
          }),
        });

        if (!res.ok) {
          const errText = await res.text();
          errorMsg = `Resend (${res.status}): ${errText}`;
          console.error("[Email] Resend API error:", errorMsg);
        } else {
          sent = true;
        }
      } catch (err) {
        errorMsg = err instanceof Error ? err.message : "Unknown Resend error";
        console.error("[Email] Network error:", errorMsg);
      }
    }
  }

  await saveEmailLog({
    id: logId,
    event_type: meta?.eventType || "general",
    order_number: meta?.orderNumber || null,
    recipient_email: recipients.join(", "),
    subject,
    provider,
    status: sent ? "sent" : "failed",
    error_message: errorMsg || null,
  });

  return {
    sent,
    provider,
    to: recipients,
    logId,
    ...(errorMsg ? { error: errorMsg } : {}),
  };
}

function escapeHtml(val: string | number | null | undefined): string {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function wrapLayout(title: string, bodyHtml: string, siteUrl: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F5F5F6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#282C3F;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#FFFFFF;border:1px solid #E5E7EB;border-radius:4px;overflow:hidden;">
          <tr>
            <td style="background:#282C3F;padding:20px 28px;border-bottom:4px solid #FF3F6C;">
              <a href="${escapeHtml(siteUrl)}" style="text-decoration:none;color:#FFFFFF;font-size:22px;font-weight:800;letter-spacing:2px;text-transform:uppercase;">
                ${escapeHtml(STORE_NAME)}
              </a>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="background:#FAFBFC;padding:18px 28px;border-top:1px solid #E5E7EB;font-size:12px;color:#7E818C;line-height:1.6;">
              Need help? Visit <a href="${escapeHtml(siteUrl)}/contact" style="color:#FF3F6C;text-decoration:none;font-weight:700;">Contact Support</a> or track orders at <a href="${escapeHtml(siteUrl)}/orders" style="color:#282C3F;text-decoration:none;font-weight:700;">My Orders</a>.<br/>
              &copy; ${new Date().getFullYear()} ${escapeHtml(STORE_NAME)} Fashion India.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function renderItemsTable(order: Order): string {
  const rows = (order.order_items || [])
    .map(
      (item) => `
      <tr>
        <td style="padding:10px 8px;border-bottom:1px solid #EFEFEF;font-size:13px;">
          <strong style="color:#282C3F;">${escapeHtml(item.product_brand)}</strong><br/>
          <span style="color:#535766;">${escapeHtml(item.product_title)}</span><br/>
          <span style="font-size:11px;color:#7E818C;">Size: ${escapeHtml(item.size)} &nbsp;|&nbsp; Qty: ${item.quantity}</span>
        </td>
        <td align="right" style="padding:10px 8px;border-bottom:1px solid #EFEFEF;font-size:13px;font-weight:700;white-space:nowrap;">
          ${formatINR(item.price_at_purchase * item.quantity)}
        </td>
      </tr>
    `
    )
    .join("");

  return `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;margin:16px 0;">
      <thead>
        <tr>
          <th align="left" style="background:#FAFBFC;padding:8px;font-size:11px;text-transform:uppercase;color:#7E818C;border-bottom:1px solid #E5E7EB;">Item</th>
          <th align="right" style="background:#FAFBFC;padding:8px;font-size:11px;text-transform:uppercase;color:#7E818C;border-bottom:1px solid #E5E7EB;">Price</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  `;
}

export function buildOrderConfirmationEmail(order: Order, siteUrl: string) {
  const subject = `Order Confirmed: ${order.order_number} — ${STORE_NAME}`;
  const addr = order.shipping_address;

  const body = `
    <p style="margin:0 0 6px;font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:1px;color:#14958F;">
      Order Confirmed
    </p>
    <h1 style="margin:0 0 12px;font-size:22px;color:#282C3F;">
      Thank you, ${escapeHtml(addr.full_name)}!
    </h1>
    <p style="margin:0 0 18px;font-size:14px;color:#535766;line-height:1.6;">
      We have received your order <strong>${escapeHtml(order.order_number)}</strong>. Our seller is packing your items and will share tracking details as soon as it ships.
    </p>

    <div style="background:#FAFBFC;border:1px solid #E5E7EB;padding:14px;border-radius:3px;font-size:13px;line-height:1.6;margin-bottom:16px;">
      <strong>Payment Mode:</strong> ${escapeHtml(order.payment_method)} (${escapeHtml(order.payment_status)})<br/>
      <strong>Delivering To:</strong> ${escapeHtml(addr.address_line)}${addr.locality ? `, ${escapeHtml(addr.locality)}` : ""}, ${escapeHtml(addr.city)}, ${escapeHtml(addr.state)} - ${escapeHtml(addr.pincode)}<br/>
      <strong>Mobile:</strong> +91 ${escapeHtml(addr.phone)}
    </div>

    ${renderItemsTable(order)}

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-size:13px;line-height:1.8;">
      <tr><td style="color:#535766;">Subtotal</td><td align="right">${formatINR(order.subtotal)}</td></tr>
      ${
        order.discount_amount > 0
          ? `<tr><td style="color:#03A685;">Coupon (${escapeHtml(order.coupon_code || "PROMO")})</td><td align="right" style="color:#03A685;font-weight:700;">-${formatINR(order.discount_amount)}</td></tr>`
          : ""
      }
      <tr><td style="color:#535766;">Shipping</td><td align="right">${order.shipping_fee === 0 ? "FREE" : formatINR(order.shipping_fee)}</td></tr>
      <tr>
        <td style="padding-top:8px;border-top:2px solid #282C3F;font-size:15px;font-weight:800;">Total Payable</td>
        <td align="right" style="padding-top:8px;border-top:2px solid #282C3F;font-size:15px;font-weight:800;">${formatINR(order.total_amount)}</td>
      </tr>
    </table>

    <div style="margin-top:24px;text-align:center;">
      <a href="${escapeHtml(siteUrl)}/orders" style="display:inline-block;background:#FF3F6C;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:800;text-transform:uppercase;letter-spacing:1px;padding:12px 26px;border-radius:3px;">
        Track Your Order
      </a>
    </div>
  `;

  return { subject, html: wrapLayout(subject, body, siteUrl) };
}

export function buildSellerNewOrderEmail(
  order: Order,
  shopName: string,
  siteUrl: string
) {
  const subject = `New Order Received: ${order.order_number} (${formatINR(order.total_amount)})`;
  const addr = order.shipping_address;

  const body = `
    <p style="margin:0 0 6px;font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:1px;color:#FF3F6C;">
      New Seller Order Alert
    </p>
    <h1 style="margin:0 0 12px;font-size:21px;color:#282C3F;">
      You have a new order for ${escapeHtml(shopName)}!
    </h1>
    <p style="margin:0 0 16px;font-size:14px;color:#535766;line-height:1.6;">
      Order <strong>${escapeHtml(order.order_number)}</strong> is ready to be packed and dispatched. Open your Seller Panel to print the shipping label and enter the courier AWB tracking number.
    </p>

    <div style="background:#FFF8EB;border:1px solid #FDE68A;padding:14px;border-radius:3px;font-size:13px;line-height:1.6;margin-bottom:16px;">
      <strong>Payment:</strong> ${escapeHtml(order.payment_method)} (${escapeHtml(order.payment_status)})<br/>
      <strong>Order Total:</strong> ${formatINR(order.total_amount)}<br/>
      <strong>Ship To:</strong> ${escapeHtml(addr.full_name)}, ${escapeHtml(addr.city)}, ${escapeHtml(addr.state)} - ${escapeHtml(addr.pincode)} (+91 ${escapeHtml(addr.phone)})
    </div>

    ${renderItemsTable(order)}

    <div style="margin-top:24px;text-align:center;">
      <a href="${escapeHtml(siteUrl)}/admin" style="display:inline-block;background:#282C3F;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:800;text-transform:uppercase;letter-spacing:1px;padding:12px 26px;border-radius:3px;">
        Open Seller Panel &amp; Print Label
      </a>
    </div>
  `;

  return { subject, html: wrapLayout(subject, body, siteUrl) };
}

export function buildOrderStatusEmail(
  order: Order,
  newStatus: OrderStatus,
  siteUrl: string
) {
  const subject = `Order ${order.order_number} is now ${newStatus} — ${STORE_NAME}`;
  const trackingUrl = order.tracking_number
    ? getTrackingUrl(order.courier_name, order.tracking_number)
    : null;

  const statusHeadline: Record<OrderStatus, string> = {
    "Order Placed": "Your order has been placed.",
    Packed: "Your order has been packed and is ready for courier pickup.",
    Shipped: "Your package is on its way!",
    "Out for Delivery": "Your package is out for delivery today!",
    Delivered: "Your order has been delivered!",
    Cancelled: "Your order has been cancelled.",
  };

  const body = `
    <p style="margin:0 0 6px;font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:1px;color:#14958F;">
      Order Status Update
    </p>
    <h1 style="margin:0 0 12px;font-size:21px;color:#282C3F;">
      ${escapeHtml(statusHeadline[newStatus])}
    </h1>
    <p style="margin:0 0 16px;font-size:14px;color:#535766;line-height:1.6;">
      Order <strong>${escapeHtml(order.order_number)}</strong> status changed to <strong>${escapeHtml(newStatus)}</strong>.
    </p>

    ${
      order.tracking_number
        ? `<div style="background:#EFF6FF;border:1px solid #BFDBFE;padding:14px;border-radius:3px;font-size:13px;line-height:1.6;margin-bottom:16px;">
            <strong>Courier Partner:</strong> ${escapeHtml(order.courier_name || "Courier")}<br/>
            <strong>Tracking ID (AWB):</strong> <code style="background:#FFFFFF;padding:2px 6px;border:1px solid #BFDBFE;font-weight:700;">${escapeHtml(order.tracking_number)}</code>
          </div>`
        : ""
    }

    ${renderItemsTable(order)}

    <div style="margin-top:24px;text-align:center;">
      ${
        trackingUrl && trackingUrl !== "#"
          ? `<a href="${escapeHtml(trackingUrl)}" style="display:inline-block;background:#14958F;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:800;text-transform:uppercase;letter-spacing:1px;padding:12px 22px;border-radius:3px;margin-right:8px;">
              Track Package
            </a>`
          : ""
      }
      <a href="${escapeHtml(siteUrl)}/orders" style="display:inline-block;background:#FF3F6C;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:800;text-transform:uppercase;letter-spacing:1px;padding:12px 22px;border-radius:3px;">
        View Order Details
      </a>
    </div>
  `;

  return { subject, html: wrapLayout(subject, body, siteUrl) };
}

export function buildOrderCancelledEmail(
  order: Order,
  recipientType: "customer" | "seller",
  siteUrl: string
) {
  const subject =
    recipientType === "seller"
      ? `Order Cancelled by Customer: ${order.order_number}`
      : `Order Cancelled: ${order.order_number} — ${STORE_NAME}`;

  const body = `
    <p style="margin:0 0 6px;font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:1px;color:#DC2626;">
      Order Cancelled
    </p>
    <h1 style="margin:0 0 12px;font-size:21px;color:#282C3F;">
      Order ${escapeHtml(order.order_number)} has been cancelled
    </h1>
    <p style="margin:0 0 16px;font-size:14px;color:#535766;line-height:1.6;">
      ${
        recipientType === "seller"
          ? "The customer cancelled this order before shipment. Do not dispatch this package — your product inventory has been restored automatically."
          : order.payment_status === "Paid"
          ? "Your order has been cancelled as requested. Any prepaid amount will be refunded to your original payment source within 5–7 business days."
          : "Your order has been cancelled as requested. No payment is due."
      }
    </p>
    ${renderItemsTable(order)}
  `;

  return { subject, html: wrapLayout(subject, body, siteUrl) };
}

export function buildReturnRequestedSellerEmail(order: Order, siteUrl: string) {
  const subject = `Return Requested: ${order.order_number} — Action Needed`;
  const body = `
    <p style="margin:0 0 6px;font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:1px;color:#D97706;">
      Return Request Received
    </p>
    <h1 style="margin:0 0 12px;font-size:21px;color:#282C3F;">
      Customer requested a return for ${escapeHtml(order.order_number)}
    </h1>
    <div style="background:#FFFBEB;border:1px solid #FDE68A;padding:14px;border-radius:3px;font-size:13px;line-height:1.6;margin-bottom:16px;">
      <strong>Reason:</strong> ${escapeHtml(order.return_reason || "Not specified")}<br/>
      ${order.return_note ? `<strong>Customer Note:</strong> ${escapeHtml(order.return_note)}<br/>` : ""}
      <strong>Order Amount:</strong> ${formatINR(order.total_amount)}
    </div>
    <div style="margin-top:20px;text-align:center;">
      <a href="${escapeHtml(siteUrl)}/admin" style="display:inline-block;background:#282C3F;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:800;text-transform:uppercase;letter-spacing:1px;padding:12px 24px;border-radius:3px;">
        Review Return in Seller Panel
      </a>
    </div>
  `;
  return { subject, html: wrapLayout(subject, body, siteUrl) };
}

export function buildReturnDecisionEmail(
  order: Order,
  returnStatus: ReturnStatus,
  siteUrl: string
) {
  const subject = `Return ${returnStatus}: Order ${order.order_number} — ${STORE_NAME}`;
  const messages: Record<string, string> = {
    Approved:
      "Your return request has been approved! Our courier partner will contact you shortly for doorstep pickup.",
    Rejected:
      "Your return request could not be approved under our return policy. Contact support if you need assistance.",
    Refunded:
      "Your refund has been processed! Prepaid refunds reflect within 5–7 business days.",
  };

  const body = `
    <p style="margin:0 0 6px;font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:1px;color:#14958F;">
      Return Update
    </p>
    <h1 style="margin:0 0 12px;font-size:21px;color:#282C3F;">
      Return ${escapeHtml(returnStatus)} for ${escapeHtml(order.order_number)}
    </h1>
    <p style="margin:0 0 16px;font-size:14px;color:#535766;line-height:1.6;">
      ${escapeHtml(messages[returnStatus] || "Your return status has been updated.")}
    </p>
    <div style="margin-top:20px;text-align:center;">
      <a href="${escapeHtml(siteUrl)}/orders" style="display:inline-block;background:#FF3F6C;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:800;text-transform:uppercase;letter-spacing:1px;padding:12px 24px;border-radius:3px;">
        View My Orders
      </a>
    </div>
  `;

  return { subject, html: wrapLayout(subject, body, siteUrl) };
}

export function buildSellerApprovedEmail(
  ownerName: string,
  shopName: string,
  siteUrl: string
) {
  const subject = `Welcome to ${STORE_NAME}! "${shopName}" is Approved to Sell`;
  const body = `
    <p style="margin:0 0 6px;font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:1px;color:#14958F;">
      Seller Account Activated
    </p>
    <h1 style="margin:0 0 12px;font-size:22px;color:#282C3F;">
      Congratulations, ${escapeHtml(ownerName)}!
    </h1>
    <p style="margin:0 0 16px;font-size:14px;color:#535766;line-height:1.6;">
      Your shopkeeper application for <strong>${escapeHtml(shopName)}</strong> has been approved. Your Seller Panel is now live!
    </p>
    <ul style="margin:0 0 20px;padding-left:18px;font-size:13px;color:#535766;line-height:1.8;">
      <li>Add your pickup address and UPI / Bank details under <strong>Store Profile</strong>.</li>
      <li>Upload your clothing products with automatic image optimization.</li>
      <li>Print shipping labels, attach courier tracking IDs, and track payouts directly in your dashboard.</li>
    </ul>
    <div style="margin-top:20px;text-align:center;">
      <a href="${escapeHtml(siteUrl)}/admin" style="display:inline-block;background:#FF3F6C;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:800;text-transform:uppercase;letter-spacing:1px;padding:12px 26px;border-radius:3px;">
        Open Seller Dashboard
      </a>
    </div>
  `;

  return { subject, html: wrapLayout(subject, body, siteUrl) };
}