import { Order } from "@/types";
import { formatINR, STORE_NAME } from "@/lib/utils";

export const COURIER_PARTNERS = [
  "Delhivery",
  "Blue Dart",
  "DTDC",
  "India Post",
  "Xpressbees",
  "Ecom Express",
  "Shadowfax",
  "Shiprocket",
  "Other",
] as const;

export function getTrackingUrl(
  courierName: string | null | undefined,
  trackingNumber: string | null | undefined
): string {
  const awb = (trackingNumber || "").trim();
  if (!awb) return "#";
  const courier = (courierName || "").toLowerCase();

  if (courier.includes("delhivery")) {
    return `https://www.delhivery.com/track/package/${encodeURIComponent(awb)}`;
  }
  if (courier.includes("blue")) {
    return `https://www.bluedart.com/tracking?handler=tnt&action=awbquery&awb=awb&numbers=${encodeURIComponent(awb)}`;
  }
  if (courier.includes("dtdc")) {
    return `https://www.dtdc.in/trace.asp?strCnno=${encodeURIComponent(awb)}`;
  }
  if (courier.includes("india post")) {
    return `https://www.indiapost.gov.in/_layouts/15/dop.portal.tracking/trackconsignment.aspx`;
  }
  if (courier.includes("xpressbees")) {
    return `https://www.xpressbees.com/shipment/tracking?awbNo=${encodeURIComponent(awb)}`;
  }
  if (courier.includes("shiprocket")) {
    return `https://www.shiprocket.in/shipment-tracking/?id=${encodeURIComponent(awb)}`;
  }
  if (courier.includes("ecom")) {
    return `https://ecomexpress.in/tracking/?awb_field=${encodeURIComponent(awb)}`;
  }
  if (courier.includes("shadowfax")) {
    return `https://tracker.shadowfax.in/#/track/${encodeURIComponent(awb)}`;
  }

  return `https://www.google.com/search?q=${encodeURIComponent(
    `${courierName || "courier"} track ${awb}`
  )}`;
}

function escapeHtml(value: string | number | null | undefined): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Opens a crisp, printable Indian GST Tax Invoice (prices inclusive of GST).
 * Apparel <= ₹1000 attracts 5% GST; > ₹1000 attracts 12% GST.
 */
export function openInvoiceWindow(order: Order): boolean {
  const win = window.open("", "_blank", "width=900,height=780");
  if (!win) return false;

  const isIntraState =
    (order.shipping_address.state || "").toLowerCase() === "west bengal";
  const invoiceDate = new Date(order.created_at).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  let totalTaxable = 0;
  let totalTax = 0;

  const itemRowsHtml = (order.order_items || [])
    .map((item, idx) => {
      const lineTotal = item.price_at_purchase * item.quantity;
      const gstRate = item.price_at_purchase <= 1000 ? 5 : 12;
      const taxable = lineTotal / (1 + gstRate / 100);
      const tax = lineTotal - taxable;
      totalTaxable += taxable;
      totalTax += tax;

      return `
        <tr>
          <td>${idx + 1}</td>
          <td>
            <strong>${escapeHtml(item.product_brand)}</strong><br/>
            <span style="color:#535766;">${escapeHtml(item.product_title)}</span><br/>
            <span style="font-size:11px;color:#7E818C;">Size: ${escapeHtml(item.size)} · HSN: 6109</span>
          </td>
          <td style="text-align:center;">${item.quantity}</td>
          <td style="text-align:right;">${formatINR(item.price_at_purchase)}</td>
          <td style="text-align:right;">₹${taxable.toFixed(2)}</td>
          <td style="text-align:right;">${gstRate}% (₹${tax.toFixed(2)})</td>
          <td style="text-align:right;font-weight:700;">${formatINR(lineTotal)}</td>
        </tr>
      `;
    })
    .join("");

  const taxSummaryLine = isIntraState
    ? `CGST: ₹${(totalTax / 2).toFixed(2)} &nbsp;|&nbsp; SGST: ₹${(totalTax / 2).toFixed(2)}`
    : `IGST: ₹${totalTax.toFixed(2)}`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Tax Invoice - ${escapeHtml(order.order_number)}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #282C3F; margin: 0; padding: 32px; background: #fff; }
    .container { max-width: 820px; margin: 0 auto; border: 1px solid #E5E7EB; padding: 28px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #282C3F; padding-bottom: 16px; }
    .brand { font-size: 24px; font-weight: 800; letter-spacing: 2px; text-transform: uppercase; color: #FF3F6C; }
    .meta { text-align: right; font-size: 12px; line-height: 1.6; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin: 20px 0; font-size: 13px; line-height: 1.5; }
    .box { background: #FAFBFC; border: 1px solid #E5E7EB; padding: 14px; }
    .box h3 { margin: 0 0 6px; font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #7E818C; }
    table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 12.5px; }
    th { background: #282C3F; color: #fff; text-align: left; padding: 10px 8px; font-size: 11px; text-transform: uppercase; }
    td { border-bottom: 1px solid #E5E7EB; padding: 10px 8px; vertical-align: top; }
    .totals { width: 320px; margin-left: auto; margin-top: 18px; font-size: 13px; }
    .totals-row { display: flex; justify-content: space-between; padding: 5px 0; }
    .grand { border-top: 2px solid #282C3F; margin-top: 8px; padding-top: 10px; font-size: 16px; font-weight: 800; }
    .tax-note { margin-top: 14px; padding: 10px 12px; background: #F5F5F6; font-size: 11.5px; color: #535766; }
    .footer { margin-top: 28px; border-top: 1px solid #E5E7EB; padding-top: 12px; font-size: 11px; color: #7E818C; display: flex; justify-content: space-between; }
    .print-bar { max-width: 820px; margin: 0 auto 14px; text-align: right; }
    .print-btn { background: #FF3F6C; color: #fff; border: none; padding: 10px 18px; font-weight: 700; font-size: 12px; text-transform: uppercase; letter-spacing: 1px; cursor: pointer; }
    @media print { .print-bar { display: none; } body { padding: 0; } .container { border: none; } }
  </style>
</head>
<body>
  <div class="print-bar">
    <button class="print-btn" onclick="window.print()">Print / Save PDF</button>
  </div>
  <div class="container">
    <div class="header">
      <div>
        <div class="brand">${escapeHtml(STORE_NAME)}</div>
        <div style="font-size:12px;color:#535766;margin-top:4px;">Tax Invoice / Retail Receipt (Inclusive of GST)</div>
      </div>
      <div class="meta">
        <div><strong>Invoice No:</strong> INV-${escapeHtml(order.order_number)}</div>
        <div><strong>Order ID:</strong> ${escapeHtml(order.order_number)}</div>
        <div><strong>Order Date:</strong> ${escapeHtml(invoiceDate)}</div>
        <div><strong>Payment:</strong> ${escapeHtml(order.payment_method)} (${escapeHtml(order.payment_status)})</div>
      </div>
    </div>

    <div class="grid">
      <div class="box">
        <h3>Sold &amp; Dispatched Via</h3>
        <strong>${escapeHtml(STORE_NAME)} Fashion India</strong><br/>
        Sector V, Salt Lake, Kolkata<br/>
        West Bengal – 700091, India<br/>
        Support: support@${escapeHtml(STORE_NAME.toLowerCase())}.in
      </div>
      <div class="box">
        <h3>Billed &amp; Shipped To</h3>
        <strong>${escapeHtml(order.shipping_address.full_name)}</strong><br/>
        ${escapeHtml(order.shipping_address.address_line)}<br/>
        ${order.shipping_address.locality ? `${escapeHtml(order.shipping_address.locality)}<br/>` : ""}
        ${escapeHtml(order.shipping_address.city)}, ${escapeHtml(order.shipping_address.state)} – ${escapeHtml(order.shipping_address.pincode)}<br/>
        Mobile: +91 ${escapeHtml(order.shipping_address.phone)}
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Item Description</th>
          <th style="text-align:center;">Qty</th>
          <th style="text-align:right;">Unit Price</th>
          <th style="text-align:right;">Taxable</th>
          <th style="text-align:right;">GST</th>
          <th style="text-align:right;">Total</th>
        </tr>
      </thead>
      <tbody>
        ${itemRowsHtml}
      </tbody>
    </table>

    <div class="totals">
      <div class="totals-row"><span>Subtotal (Incl. GST)</span><span>${formatINR(order.subtotal)}</span></div>
      ${
        order.discount_amount > 0
          ? `<div class="totals-row" style="color:#03A685;"><span>Coupon Discount (${escapeHtml(order.coupon_code || "PROMO")})</span><span>-${formatINR(order.discount_amount)}</span></div>`
          : ""
      }
      <div class="totals-row"><span>Shipping Fee</span><span>${order.shipping_fee === 0 ? "FREE" : formatINR(order.shipping_fee)}</span></div>
      <div class="totals-row grand"><span>Grand Total</span><span>${formatINR(order.total_amount)}</span></div>
    </div>

    <div class="tax-note">
      <strong>Tax Breakdown (Included in Price):</strong> Taxable Value: ₹${totalTaxable.toFixed(2)} &nbsp;|&nbsp; ${taxSummaryLine}
      ${
        order.tracking_number
          ? `<br/><strong>Shipment Info:</strong> ${escapeHtml(order.courier_name || "Courier")} — AWB: ${escapeHtml(order.tracking_number)}`
          : ""
      }
    </div>

    <div class="footer">
      <span>This is a computer-generated invoice and does not require a physical signature.</span>
      <span>14-Day Easy Returns • ${escapeHtml(STORE_NAME)}</span>
    </div>
  </div>
</body>
</html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
  return true;
}

/**
 * Opens a crisp, printable Shipping Label / Packing Slip for Shopkeepers & Admins.
 */
export function openShippingLabelWindow(order: Order): boolean {
  const win = window.open("", "_blank", "width=620,height=820");
  if (!win) return false;

  const isCod = order.payment_method === "COD" && order.payment_status !== "Paid";
  const orderDate = new Date(order.created_at).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const itemsHtml = (order.order_items || [])
    .map(
      (item, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td><strong>${escapeHtml(item.product_brand)}</strong> — ${escapeHtml(item.product_title)}</td>
        <td style="text-align:center;font-weight:700;">${escapeHtml(item.size)}</td>
        <td style="text-align:center;font-weight:700;">${item.quantity}</td>
      </tr>
    `
    )
    .join("");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Shipping Label - ${escapeHtml(order.order_number)}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #111; margin: 0; padding: 24px; background: #f3f4f6; }
    .print-bar { max-width: 480px; margin: 0 auto 12px; text-align: right; }
    .print-btn { background: #282C3F; color: #fff; border: none; padding: 9px 16px; font-weight: 700; font-size: 12px; text-transform: uppercase; cursor: pointer; }
    .label { max-width: 480px; margin: 0 auto; background: #fff; border: 2px solid #111; }
    .row { border-bottom: 2px solid #111; padding: 14px 16px; }
    .row:last-child { border-bottom: none; }
    .top { display: flex; justify-content: space-between; align-items: center; }
    .store { font-size: 20px; font-weight: 900; letter-spacing: 2px; text-transform: uppercase; }
    .pay-badge { border: 2px solid #111; padding: 6px 12px; text-align: center; font-weight: 900; font-size: 13px; background: ${isCod ? "#FEF3C7" : "#D1FAE5"}; }
    .awb { text-align: center; font-family: monospace; font-size: 18px; font-weight: 800; letter-spacing: 2px; padding: 10px; background: #F9FAFB; border: 1px dashed #111; }
    .tag { font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; color: #555; margin-bottom: 4px; }
    .addr { font-size: 14px; line-height: 1.45; }
    .pin { font-size: 18px; font-weight: 900; margin-top: 4px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 6px; }
    th, td { border: 1px solid #333; padding: 6px; text-align: left; }
    th { background: #eee; font-size: 10px; text-transform: uppercase; }
    @media print { body { background: #fff; padding: 0; } .print-bar { display: none; } }
  </style>
</head>
<body>
  <div class="print-bar">
    <button class="print-btn" onclick="window.print()">Print Shipping Label</button>
  </div>
  <div class="label">
    <div class="row top">
      <div>
        <div class="store">${escapeHtml(STORE_NAME)}</div>
        <div style="font-size:11px;">Date: ${escapeHtml(orderDate)}</div>
      </div>
      <div class="pay-badge">
        ${isCod ? `COD<br/>COLLECT ${formatINR(order.total_amount)}` : `PREPAID<br/>DO NOT COLLECT`}
      </div>
    </div>

    <div class="row">
      <div class="tag">Order ID ${order.courier_name ? `· ${escapeHtml(order.courier_name)}` : ""}</div>
      <div class="awb">${escapeHtml(order.tracking_number || order.order_number)}</div>
      <div style="text-align:center;font-size:11px;margin-top:4px;">Order Ref: <strong>${escapeHtml(order.order_number)}</strong></div>
    </div>

    <div class="row">
      <div class="tag">Deliver To (Customer)</div>
      <div class="addr">
        <strong style="font-size:16px;">${escapeHtml(order.shipping_address.full_name)}</strong><br/>
        ${escapeHtml(order.shipping_address.address_line)}<br/>
        ${order.shipping_address.locality ? `${escapeHtml(order.shipping_address.locality)}<br/>` : ""}
        ${escapeHtml(order.shipping_address.city)}, ${escapeHtml(order.shipping_address.state)}<br/>
        <div class="pin">PIN: ${escapeHtml(order.shipping_address.pincode)}</div>
        <div style="margin-top:4px;"><strong>Phone:</strong> +91 ${escapeHtml(order.shipping_address.phone)}</div>
      </div>
    </div>

    <div class="row">
      <div class="tag">Packing Checklist (${(order.order_items || []).reduce((s, i) => s + i.quantity, 0)} Items)</div>
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Product</th>
            <th style="text-align:center;">Size</th>
            <th style="text-align:center;">Qty</th>
          </tr>
        </thead>
        <tbody>
          ${itemsHtml}
        </tbody>
      </table>
    </div>

    <div class="row" style="font-size:11px;line-height:1.5;">
      <div class="tag">If Undelivered, Return To</div>
      <strong>${escapeHtml(STORE_NAME)} Marketplace Fulfillment</strong> · Sector V, Salt Lake, Kolkata, WB – 700091
    </div>
  </div>
</body>
</html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
  return true;
}