export interface RazorpayCheckoutParams {
  orderIds: string[];
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  onSuccess: () => void;
  onFailure: (message: string) => void;
  onDismiss?: () => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, cb: (resp: { error?: { description?: string } }) => void) => void;
    };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window !== "undefined" && window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export async function startRazorpayPayment({
  orderIds,
  customerName,
  customerEmail,
  customerPhone,
  onSuccess,
  onFailure,
  onDismiss,
}: RazorpayCheckoutParams) {
  const loaded = await loadRazorpayScript();
  if (!loaded || !window.Razorpay) {
    onFailure("Could not load Razorpay Checkout. Please check your internet connection.");
    return;
  }

  // 1. Create Razorpay order on server using DB-verified total
  const orderRes = await fetch("/api/razorpay/order", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ orderIds }),
  });

  const orderData = await orderRes.json();
  if (!orderRes.ok) {
    onFailure(orderData.error || "Failed to initialize payment.");
    return;
  }

  // 2. Open Razorpay Checkout Modal
  const rzp = new window.Razorpay({
    key: orderData.keyId,
    amount: orderData.amount,
    currency: orderData.currency,
    name: "VastraStore",
    description: "Order Payment",
    order_id: orderData.razorpayOrderId,
    prefill: {
      name: customerName || "",
      email: customerEmail || "",
      contact: customerPhone || "",
    },
    theme: {
      color: "#FF3F6C",
    },
    modal: {
      ondismiss: () => {
        if (onDismiss) onDismiss();
      },
    },
    handler: async (response: {
      razorpay_order_id: string;
      razorpay_payment_id: string;
      razorpay_signature: string;
    }) => {
      try {
        // 3. Verify HMAC signature on server
        const verifyRes = await fetch("/api/razorpay/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(response),
        });
        const verifyData = await verifyRes.json();
        if (!verifyRes.ok || !verifyData.verified) {
          onFailure(verifyData.error || "Payment verification failed.");
          return;
        }
        onSuccess();
      } catch {
        onFailure("Network error while verifying payment.");
      }
    },
  });

  rzp.on("payment.failed", (resp) => {
    onFailure(resp?.error?.description || "Payment failed. Please try again.");
  });

  rzp.open();
}