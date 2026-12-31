"use client";

import { useActionState, useState } from "react";
import registerAction from "@/actions/registerAction";
import { Divider, Field, FormMessage, PrimaryButton } from "@/components/auth/fields";
import GoogleButton from "@/components/auth/GoogleButton";
import { track } from "@/lib/analytics";

export default function SignupForm() {
  const [state, formAction, isPending] = useActionState(registerAction, {
    error: null as string | null,
    success: null as string | null,
  });
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const mismatch = confirm.length > 0 && password !== confirm;

  if (state.success) {
    return (
      <div className="space-y-4">
        <FormMessage kind="success">{state.success}</FormMessage>
        <p className="text-sm leading-relaxed text-graphite-soft">
          Open the link in this same browser, so any photo you brought from the Photo Lab is waiting for you.
        </p>
      </div>
    );
  }

  return (
    <>
      <form action={formAction} onSubmit={() => track("signup_started")} className="space-y-5">
        <Field label="Your name" type="text" name="name" required autoComplete="name" maxLength={100} />
        <Field label="Email" type="email" name="email" required autoComplete="email" />
        <Field
          label="Password"
          type="password"
          name="password"
          required
          minLength={8}
          autoComplete="new-password"
          hint="At least 8 characters."
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <Field
          label="Confirm password"
          type="password"
          name="confirm_password"
          required
          minLength={8}
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          aria-invalid={mismatch}
        />
        {mismatch && <FormMessage kind="error">The two passwords don&rsquo;t match yet.</FormMessage>}
        {state.error && <FormMessage kind="error">{state.error}</FormMessage>}
        <PrimaryButton disabled={isPending || mismatch}>{isPending ? "Creating your account…" : "Create account"}</PrimaryButton>
      </form>
      <Divider>or</Divider>
      <GoogleButton label="Sign up with Google" />
    </>
  );
}
