// actions/razorpayCheckout.ts
"use server";

import Razorpay from "razorpay";
import { revalidatePath } from "next/cache";
import { createClient } from "@/utils/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { verifyCheckoutSignature } from "@/lib/payments";

function getRazorpay(): Razorpay {
  const key_id = process.env.RAZORPAY_KEY_ID;
  const key_secret = process.env.RAZORPAY_KEY_SECRET;
  if (!key_id || !key_secret) throw new Error("Payments are not configured.");
  return new Razorpay({ key_id, key_secret });
}

export type CheckoutResult =
  | {
      success: true;
      orderId: string;
      amount: number;
      currency: string;
      description: string;
      keyId: string;
    }
  | { success: false; error: string };

/**
 * Create a Razorpay order for a catalogue pack. The browser sends only the
 * pack id; the price and the credit count come from the credit_packages table.
 */
export async function createCheckoutOrder(packageId: string): Promise<CheckoutResult> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { success: false, error: "Please sign in to buy credits." };

    const admin = getSupabaseAdmin();
    const { data: pack } = await admin
      .from("credit_packages")
      .select("id, name, credits, amount_minor, currency")
      .eq("id", String(packageId))
      .eq("active", true)
      .maybeSingle();
    if (!pack) return { success: false, error: "That pack is not available." };

    const order = await getRazorpay().orders.create({
      amount: pack.amount_minor,
      currency: pack.currency,
      receipt: `phixl_${Date.now()}`,
      notes: { userId: user.id, packageId: pack.id },
    });

    const { error } = await admin.rpc("create_payment_order", {
      p_order_id: order.id,
      p_user_id: user.id,
      p_package_id: pack.id,
    });
    if (error) throw new Error(error.message);

    return {
      success: true,
      orderId: order.id,
      amount: pack.amount_minor,
      currency: pack.currency,
      description: `${pack.name} · Phixl AI`,
      keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ?? process.env.RAZORPAY_KEY_ID ?? "",
    };
  } catch (error) {
    console.error("[checkout] order creation failed:", error instanceof Error ? error.message : error);
    return { success: false, error: "We couldn't start checkout. Please try again." };
  }
}

/**
 * Fast path after the Razorpay popup closes: confirm the payment with
 * Razorpay and grant credits straight away, instead of waiting for the webhook.
 *
 * It calls the same idempotent grant_purchase function as the webhook, so
 * whichever arrives first wins and the other is a harmless no-op.
 */
export async function verifyPayment(input: {
  orderId: string;
  paymentId: string;
  signature: string;
}): Promise<{ success: boolean; credited: boolean }> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { success: false, credited: false };

    const { orderId, paymentId, signature } = input;
    if (![orderId, paymentId, signature].every((v) => typeof v === "string" && v.length < 200)) {
      return { success: false, credited: false };
    }

    if (!verifyCheckoutSignature(orderId, paymentId, signature, process.env.RAZORPAY_KEY_SECRET)) {
      return { success: false, credited: false };
    }

    const admin = getSupabaseAdmin();
    const { data: row } = await admin
      .from("payments")
      .select("user_id")
      .eq("order_id", orderId)
      .maybeSingle();
    if (!row || row.user_id !== user.id) return { success: false, credited: false };

    // Ask Razorpay, not the browser, whether this payment really is captured.
    const payment = await getRazorpay().payments.fetch(paymentId);
    if (payment.status !== "captured" || payment.order_id !== orderId) {
      return { success: true, credited: false };
    }

    const { data, error } = await admin.rpc("grant_purchase", {
      p_order_id: orderId,
      p_payment_id: paymentId,
      p_amount_minor: Number(payment.amount),
      p_currency: String(payment.currency),
    });
    if (error) throw new Error(error.message);

    revalidatePath("/dashboard", "layout");
    return { success: true, credited: data === "granted" || data === "duplicate" };
  } catch (error) {
    console.error("[checkout] verify failed:", error instanceof Error ? error.message : error);
    return { success: false, credited: false };
  }
}
