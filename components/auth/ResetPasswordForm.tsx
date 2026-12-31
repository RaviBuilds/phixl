"use client";

import { useActionState } from "react";
import { updatePassword } from "@/actions/passwordActions";
import { Field, FormMessage, PrimaryButton } from "@/components/auth/fields";

export default function ResetPasswordForm() {
  const [state, action, pending] = useActionState(updatePassword, {
    error: null as string | null,
    success: null as string | null,
  });

  return (
    <form action={action} className="space-y-5">
      <Field label="New password" type="password" name="password" required minLength={8} autoComplete="new-password" hint="At least 8 characters." />
      <Field label="Confirm new password" type="password" name="confirm_password" required minLength={8} autoComplete="new-password" />
      {state.error && <FormMessage kind="error">{state.error}</FormMessage>}
      <PrimaryButton disabled={pending}>{pending ? "Saving…" : "Save new password"}</PrimaryButton>
    </form>
  );
}
