// app/api/webhook/razorpay/route.ts
// ----------------------------------------------------------------------------
// Razorpay -> Phixl. The ONLY event we act on is `payment.captured`; Razorpay
// also sends `order.paid` for the same payment, and handling both is how
// customers get double credits.
//
// Safety properties:
//   * signature checked in constant time against the RAW body
//   * credits come from the order WE created (payments table), never from the
//     payload, and only if the captured amount + currency match it
//   * grant_purchase is idempotent in Postgres, so redelivery, retries and the
//     post-checkout verify path can all race safely
//   * genuine failures return 5xx so Razorpay retries; "nothing to do" returns 200
// ----------------------------------------------------------------------------
import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { parseCapturedPayment, verifyWebhookSignature } from "@/lib/payments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = await req.text();
  const signature = req.headers.get("x-razorpay-signature");

  if (!verifyWebhookSignature(body, signature, process.env.RAZORPAY_WEBHOOK_SECRET)) {
    return new NextResponse("Invalid signature", { status: 400 });
  }

  let event: unknown;
  try {
    event = JSON.parse(body);
  } catch {
    return new NextResponse("Bad payload", { status: 400 });
  }

  const payment = parseCapturedPayment(event);
  if (!payment) {
    // Other events (order.paid, payment.authorized, ...) are acknowledged and ignored.
    return new NextResponse("Ignored", { status: 200 });
  }

  const { data, error } = await getSupabaseAdmin().rpc("grant_purchase", {
    p_order_id: payment.orderId,
    p_payment_id: payment.paymentId,
    p_amount_minor: payment.amountMinor,
    p_currency: payment.currency,
  });

  if (error) {
    console.error("[razorpay-webhook] grant_purchase failed:", error.message);
    return new NextResponse("Temporary failure", { status: 500 });
  }

  if (data === "mismatch" || data === "unknown_order") {
    // Retrying will not help. Log for a human; a refund may be needed.
    console.error(
      `[razorpay-webhook] NOT credited (${data}): payment=${payment.paymentId} order=${payment.orderId} amount=${payment.amountMinor} ${payment.currency}`,
    );
  }

  return new NextResponse("OK", { status: 200 });
}
