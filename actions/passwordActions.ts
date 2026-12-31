"use server";

import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.phixl.online";

interface FormState {
  error: string | null;
  success: string | null;
}

/** Always answers the same way, so it can't be used to find out who has an account. */
export async function requestPasswordReset(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const email = String(formData.get("email") ?? "").trim();
  if (!email || !email.includes("@")) {
    return { error: "Enter the email you signed up with.", success: null };
  }

  try {
    const supabase = await createClient();
    await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${SITE_URL}/api/auth/callback?next=/reset-password`,
    });
  } catch (error) {
    console.error("[password] reset request failed:", error instanceof Error ? error.message : error);
  }

  return {
    error: null,
    success: "If an account exists for that email, a reset link is on its way.",
  };
}

export async function updatePassword(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm_password") ?? "");

  if (password.length < 8) {
    return { error: "Use at least 8 characters.", success: null };
  }
  if (password !== confirm) {
    return { error: "The two passwords don't match.", success: null };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: "This reset link has expired. Request a new one.", success: null };
  }

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    return { error: "We couldn't update your password. Request a new link and try again.", success: null };
  }

  redirect("/dashboard");
}
