import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import Wordmark from "@/components/site/Wordmark";
import Container from "@/components/site/Container";
import DashboardNav from "@/components/dashboard/DashboardNav";
import LogoutBtn from "@/components/LogoutBtn";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("credits, paid_credits")
    .eq("id", user.id)
    .single();
  const credits = profile?.credits ?? 0;

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-rule bg-paper/90 backdrop-blur-sm">
        <Container className="flex h-[68px] items-center justify-between gap-6">
          <Wordmark />
          <div className="flex items-center gap-6">
            <Link
              href="/dashboard/profile#credits"
              className="flex items-baseline gap-2 border border-graphite/25 px-3 py-1.5 transition-colors hover:border-graphite"
            >
              <span className="font-display text-xl leading-none">{credits}</span>
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-graphite-faint">
                {credits === 1 ? "credit" : "credits"}
              </span>
            </Link>
            <span className="hidden sm:block">
              <LogoutBtn />
            </span>
          </div>
        </Container>
        <Container className="flex items-center justify-between">
          <DashboardNav />
          <span className="sm:hidden">
            <LogoutBtn />
          </span>
        </Container>
      </header>
      <main className="flex-1">
        <Container className="py-10 sm:py-14">{children}</Container>
      </main>
      <footer className="border-t border-rule">
        <Container className="flex flex-wrap justify-between gap-3 py-6 text-xs text-graphite-faint">
          <span>Need help? support@phixl.online</span>
          <span className="flex gap-5">
            <Link href="/privacy" className="hover:text-graphite">Privacy</Link>
            <Link href="/terms" className="hover:text-graphite">Terms</Link>
            <Link href="/refund-policy" className="hover:text-graphite">Refunds</Link>
          </span>
        </Container>
      </footer>
    </div>
  );
}
