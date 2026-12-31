"use client";

import Link from "next/link";
import { useActionState } from "react";
import { loginAction } from "@/actions/loginAction";
import { Divider, Field, FormMessage, PrimaryButton } from "@/components/auth/fields";
import GoogleButton from "@/components/auth/GoogleButton";

export default function LoginForm({ notice }: { notice?: string | null }) {
  const [state, formAction, isPending] = useActionState(loginAction, { error: null as string | null });

  return (
    <>
      {notice && (
        <div className="mb-6">
          <FormMessage kind="error">{notice}</FormMessage>
        </div>
      )}
      <form action={formAction} className="space-y-5">
        <Field label="Email" type="email" name="email" required autoComplete="email" />
        <Field label="Password" type="password" name="password" required autoComplete="current-password" />
        {state.error && <FormMessage kind="error">{state.error}</FormMessage>}
        <PrimaryButton disabled={isPending}>{isPending ? "Logging in…" : "Log in"}</PrimaryButton>
        <p className="text-sm">
          <Link href="/forgot-password" className="text-graphite-soft underline underline-offset-4 hover:text-oxblood">
            Forgot your password?
          </Link>
        </p>
      </form>
      <Divider>or</Divider>
      <GoogleButton />
    </>
  );
}
