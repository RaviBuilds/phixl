"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { createCheckoutOrder, verifyPayment } from "@/actions/razorpayCheckout";
import { track } from "@/lib/analytics";

interface RazorpaySuccess {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  handler: (response: RazorpaySuccess) => void;
  modal?: { ondismiss?: () => void };
  theme?: { color: string };
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => { open: () => void };
  }
}

interface BuyCreditsButtonProps {
  packageId?: "pack_15" | "pack_50";
  label?: string;
  className?: string;
}

const DEFAULT_CLASS =
  "flex w-full cursor-pointer items-center justify-center bg-graphite px-6 py-3.5 text-sm font-semibold text-paper transition-colors hover:bg-oxblood disabled:opacity-60 sm:w-auto";

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window !== "undefined" && window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function BuyCreditsButton({
  packageId = "pack_15",
  label,
  className,
}: BuyCreditsButtonProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const text = label ?? (packageId === "pack_50" ? "Buy 50 credits for $7.99" : "Buy 15 credits for $2.99");

  const handlePayment = async () => {
    setLoading(true);
    setMessage(null);
    track("checkout_started", { pack: packageId });

    try {
      if (!(await loadRazorpayScript()) || !window.Razorpay) {
        setMessage("Secure checkout could not load. Check your connection and try again.");
        return;
      }

      const order = await createCheckoutOrder(packageId);
      if (!order.success) {
        setMessage(order.error);
        return;
      }

      const checkout = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: "Phixl AI",
        description: order.description,
        order_id: order.orderId,
        theme: { color: "#7a1f2b" },
        modal: { ondismiss: () => setLoading(false) },
        handler: async (response) => {
          setMessage("Payment received. Adding your credits…");
          const result = await verifyPayment({
            orderId: response.razorpay_order_id,
            paymentId: response.razorpay_payment_id,
            signature: response.razorpay_signature,
          });
          if (result.credited) {
            track("purchase_completed", { pack: packageId });
            setMessage("Credits added. Thank you!");
          } else {
            setMessage(
              "Payment received. Your credits can take a minute to appear. Refresh if they don't.",
            );
          }
          setLoading(false);
          router.refresh();
        },
      });
      checkout.open();
      return;
    } catch (error) {
      console.error(error);
      setMessage("Something went wrong with the payment setup.");
    }
    setLoading(false);
  };

  return (
    <div className="flex flex-col items-start gap-2">
      <button
        disabled={loading}
        onClick={handlePayment}
        className={className ?? DEFAULT_CLASS}
      >
        {loading ? (
          <>
            <Loader2 className="mr-2 animate-spin" size={16} />
            Working…
          </>
        ) : (
          text
        )}
      </button>
      {message && (
        <p role="status" className="text-xs text-graphite-soft">
          {message}
        </p>
      )}
    </div>
  );
}
