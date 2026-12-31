// lib/payments.ts
// ----------------------------------------------------------------------------
// Pure helpers for Razorpay signatures and webhook payloads. No network, no
// database: everything here is unit-tested in tests/payments.test.ts.
// ----------------------------------------------------------------------------
import crypto from "node:crypto";

/** Constant-time comparison of two hex digests. */
function safeEqualHex(a: string, b: string): boolean {
  const ab = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  if (ab.length !== bb.length) return false;
  return crypto.timingSafeEqual(ab, bb);
}

function hmacHex(secret: string, payload: string): string {
  return crypto.createHmac("sha256", secret).update(payload).digest("hex");
}

/** Webhook signature: HMAC-SHA256 of the RAW request body with the webhook secret. */
export function verifyWebhookSignature(
  rawBody: string,
  signature: string | null,
  secret: string | undefined,
): boolean {
  if (!secret || !signature) return false;
  return safeEqualHex(hmacHex(secret, rawBody), signature);
}

/** Checkout-handler signature: HMAC-SHA256 of "order_id|payment_id" with the key secret. */
export function verifyCheckoutSignature(
  orderId: string,
  paymentId: string,
  signature: string | null | undefined,
  keySecret: string | undefined,
): boolean {
  if (!keySecret || !signature) return false;
  return safeEqualHex(hmacHex(keySecret, `${orderId}|${paymentId}`), signature);
}

export interface CapturedPayment {
  paymentId: string;
  orderId: string;
  amountMinor: number;
  currency: string;
}

/**
 * Extract a captured payment from a webhook body. Only `payment.captured` is
 * accepted: `order.paid` describes the same payment and would double-handle it.
 */
export function parseCapturedPayment(event: unknown): CapturedPayment | null {
  if (typeof event !== "object" || event === null) return null;
  const e = event as {
    event?: unknown;
    payload?: { payment?: { entity?: Record<string, unknown> } };
  };
  if (e.event !== "payment.captured") return null;

  const entity = e.payload?.payment?.entity;
  if (!entity) return null;

  const { id, order_id, amount, currency } = entity;
  if (
    typeof id !== "string" ||
    typeof order_id !== "string" ||
    typeof amount !== "number" ||
    !Number.isInteger(amount) ||
    typeof currency !== "string"
  ) {
    return null;
  }
  return { paymentId: id, orderId: order_id, amountMinor: amount, currency };
}
