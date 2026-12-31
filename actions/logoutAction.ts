"use server";

import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";

interface LogoutState {
  error: string | null;
  success: null;
}

export default async function logoutAction(_prevState: LogoutState): Promise<LogoutState> {
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signOut();
    if (error) return { error: "Could not log out. Please try again.", success: null };
  } catch {
    return { error: "Could not log out. Please try again.", success: null };
  }
  redirect("/");
}
