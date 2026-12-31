import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import AuthShell from "@/components/auth/AuthShell";
import LoginForm from "@/components/LoginForm";

export const metadata: Metadata = {
  title: "Log in",
  description: "Log in to Phixl AI to restore photos and manage your credits.",
  robots: { index: false, follow: true },
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) redirect("/dashboard");

  const { error } = await searchParams;
  const notice = error === "auth_failed" ? "That sign-in link didn\u2019t work or has expired. Please try again." : null;

  return (
    <AuthShell
      title={<>Welcome <em className="text-oxblood">back.</em></>}
      intro="Log in to restore photographs and see your gallery."
      footer={
        <>
          New here?{" "}
          <Link href="/register" className="text-graphite underline underline-offset-4 hover:text-oxblood">
            Create an account
          </Link>{" "}
          and restore 3 photos free.
        </>
      }
    >
      <LoginForm notice={notice} />
    </AuthShell>
  );
}
