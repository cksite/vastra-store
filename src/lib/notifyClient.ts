export type EmailNotificationPayload =
  | { event: "order_placed"; orderNumbers: string[] }
  | { event: "order_status_updated"; orderId: string }
  | { event: "order_cancelled_by_customer"; orderId: string }
  | { event: "return_requested"; orderId: string }
  | { event: "return_status_updated"; orderId: string }
  | { event: "seller_approved"; applicationId: string };

export function triggerEmailNotification(
  payload: EmailNotificationPayload
): void {
  fetch("/api/emails/notify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    keepalive: true,
  })
    .then(async (res) => {
      const data = await res.json().catch(() => null);
      if (!res.ok || data?.ok === false) {
        console.warn("[Vastra Email] Delivery issue:", data || res.status);
      }
    })
    .catch((err) => {
      console.warn("[Vastra Email] Network error:", err);
    });
}

export function triggerStorefrontRevalidate(slug?: string): void {
  fetch("/api/revalidate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(slug ? { slug } : {}),
    keepalive: true,
  }).catch(() => {
    // Non-blocking cache refresh
  });
}