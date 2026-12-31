import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import AuthShell from "@/components/auth/AuthShell";
import SignupForm from "@/components/SignupForm";
import { FREE_SIGNUP_CREDITS } from "@/lib/site";

export const metadata: Metadata = {
  title: "Create an account",
  description: `Create a Phixl AI account and restore ${FREE_SIGNUP_CREDITS} photos free.`,
  alternates: { canonical: "/register" },
};

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) redirect("/dashboard");

  const { from } = await searchParams;

  return (
    <AuthShell
      title={<>Restore {FREE_SIGNUP_CREDITS} photographs, <em className="text-oxblood">free.</em></>}
      intro={
        from === "lab" ? (
          <p>Your photo is waiting in this browser. Create an account and it will open in your dashboard, ready to restore.</p>
        ) : (
          <p>Free restorations carry a small Phixl watermark. Buy a pack whenever you want clean files. No subscription.</p>
        )
      }
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="text-graphite underline underline-offset-4 hover:text-oxblood">
            Log in
          </Link>
          . By creating one you agree to the{" "}
          <Link href="/terms" className="underline underline-offset-4 hover:text-oxblood">terms</Link> and{" "}
          <Link href="/privacy" className="underline underline-offset-4 hover:text-oxblood">privacy policy</Link>.
        </>
      }
    >
      <SignupForm />
    </AuthShell>
  );
}
