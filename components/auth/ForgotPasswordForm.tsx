"use client";

import { useActionState } from "react";
import { requestPasswordReset } from "@/actions/passwordActions";
import { Field, FormMessage, PrimaryButton } from "@/components/auth/fields";

export default function ForgotPasswordForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, {
    error: null as string | null,
    success: null as string | null,
  });

  if (state.success) return <FormMessage kind="success">{state.success}</FormMessage>;

  return (
    <form action={action} className="space-y-5">
      <Field label="Email" type="email" name="email" required autoComplete="email" />
      {state.error && <FormMessage kind="error">{state.error}</FormMessage>}
      <PrimaryButton disabled={pending}>{pending ? "Sending…" : "Send reset link"}</PrimaryButton>
    </form>
  );
}
