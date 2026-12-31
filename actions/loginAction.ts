"use server";

import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";

export async function loginAction(
  _prevState: { error: string | null },
  formData: FormData,
): Promise<{ error: string | null }> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "Enter your email and password." };
  }

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      // One message for every failure so the form can't be used to discover
      // which e-mail addresses have accounts.
      return { error: "That email and password don't match." };
    }
  } catch {
    return { error: "Something went wrong. Please try again." };
  }
  redirect("/dashboard");
}
