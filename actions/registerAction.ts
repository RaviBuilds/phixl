"use server";

import { createClient } from "@/utils/supabase/server";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.phixl.online";

interface RegisterState {
  error: string | null;
  success: string | null;
}

export default async function registerAction(
  _prevState: RegisterState,
  formData: FormData,
): Promise<RegisterState> {
  const name = String(formData.get("name") ?? "").trim().slice(0, 100);
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm_password") ?? "");

  if (!name || !email || !password || !confirm) {
    return { error: "Please fill in all the details and try again.", success: null };
  }
  if (password !== confirm) {
    return { error: "The two passwords don't match.", success: null };
  }
  if (password.length < 8) {
    return { error: "Use at least 8 characters for your password.", success: null };
  }

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: name },
        emailRedirectTo: `${SITE_URL}/api/auth/callback?next=/dashboard`,
      },
    });
    if (error) {
      return {
        error: "We couldn't create that account. Try a different email or sign in.",
        success: null,
      };
    }
  } catch {
    return { error: "Something went wrong. Please try again.", success: null };
  }

  return {
    error: null,
    success: "Account created. Check your email to confirm it, then log in.",
  };
}
