import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import BuyCreditsButton from "@/components/BuyCreditsButton";
import DownloadInvoiceBtn from "@/components/DownloadInvoiceBtn";
import Kicker from "@/components/marketing/Kicker";
import LogoutBtn from "@/components/LogoutBtn";
import { PACKS, perPhoto, usd } from "@/lib/site";

export const metadata: Metadata = {
  title: "Account",
  robots: { index: false, follow: false },
};

export default async function ProfilePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: profile }, { data: transactions }] = await Promise.all([
    supabase.from("profiles").select("full_name, credits, paid_credits").eq("id", user.id).single(),
    supabase.from("transactions").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
  ]);

  const fullName = profile?.full_name || "Your account";
  const email = user.email ?? "";
  const credits = profile?.credits ?? 0;
  const paid = profile?.paid_credits ?? 0;
  const free = Math.max(0, credits - paid);

  return (
    <div>
      <div className="border-b border-graphite pb-8">
        <Kicker>Account</Kicker>
        <h1 className="mt-5 font-display text-[clamp(2.4rem,5vw,4rem)] leading-[0.98] tracking-[-0.02em]">{fullName}</h1>
        <p className="mt-3 text-graphite-soft">{email}</p>
      </div>

      {/* Credits */}
      <section id="credits" className="grid scroll-mt-28 gap-10 border-b border-rule py-12 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <h2 className="font-display text-3xl">Credits</h2>
          <dl className="mt-6 grid grid-cols-3 border-y border-rule">
            {[
              ["Total", credits],
              ["Paid", paid],
              ["Free", free],
            ].map(([k, v], i) => (
              <div key={k} className={`py-5 ${i > 0 ? "border-l border-rule pl-5" : ""}`}>
                <dt className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-graphite-faint">{k}</dt>
                <dd className="mt-2 font-display text-5xl leading-none">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-sm leading-relaxed text-graphite-soft">
            Free credits are used first, and their results carry a watermark. Credits never expire. A restoration that
            fails returns its credit automatically.
          </p>
        </div>

        <div className="lg:col-span-6 lg:col-start-7">
          <h2 className="font-display text-3xl">Buy credits</h2>
          <ul className="mt-6 divide-y divide-rule border-y border-rule">
            {PACKS.map((p) => (
              <li key={p.id} className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-display text-2xl leading-tight">{p.name}</p>
                  <p className="mt-1 font-mono text-[10.5px] uppercase tracking-[0.12em] text-graphite-faint">
                    {usd(p.priceUsd)} · {perPhoto(p)} a photo · no watermark
                  </p>
                </div>
                <BuyCreditsButton packageId={p.id} label={`Buy for ${usd(p.priceUsd)}`} />
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-graphite-faint">Secure checkout by Razorpay. Prices in US dollars.</p>
        </div>
      </section>

      {/* Receipts */}
      <section className="border-b border-rule py-12">
        <h2 className="font-display text-3xl">Purchases</h2>
        {!transactions || transactions.length === 0 ? (
          <p className="mt-4 text-graphite-soft">No purchases yet. Receipts will appear here.</p>
        ) : (
          <div className="mt-6 overflow-x-auto">
            <table className="w-full min-w-[36rem] border-collapse text-left text-[15px]">
              <thead>
                <tr className="border-b border-graphite font-mono text-[10.5px] uppercase tracking-[0.14em] text-graphite-faint">
                  <th className="py-3 font-normal">Date</th>
                  <th className="py-3 font-normal">Order</th>
                  <th className="py-3 font-normal">Amount</th>
                  <th className="py-3 font-normal">Credits</th>
                  <th className="py-3 text-right font-normal">Receipt</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((tx) => (
                  <tr key={tx.id} className="border-b border-rule">
                    <td className="py-4">
                      {new Date(tx.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                    </td>
                    <td className="py-4 font-mono text-xs text-graphite-soft">{tx.razorpay_order_id}</td>
                    <td className="py-4">
                      {tx.currency === "USD" ? "$" : "₹"}
                      {Number(tx.amount).toFixed(2)}
                    </td>
                    <td className="py-4">+{tx.credits_added}</td>
                    <td className="py-4 text-right">
                      <DownloadInvoiceBtn transaction={tx} userEmail={email} fullName={fullName} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Data */}
      <section className="grid gap-6 py-12 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <h2 className="font-display text-3xl">Your data</h2>
        </div>
        <div className="space-y-4 text-[15.5px] leading-[1.7] text-graphite-soft lg:col-span-6 lg:col-start-7">
          <p>
            Original uploads are deleted as soon as each restoration ends. Restored images stay in your gallery until you
            delete them there.
          </p>
          <p>
            To delete your whole account and everything stored with it, email{" "}
            <a href="mailto:support@phixl.online?subject=Delete%20my%20account" className="text-graphite underline underline-offset-4 hover:text-oxblood">
              support@phixl.online
            </a>{" "}
            from {email || "your account address"}.
          </p>
          <LogoutBtn className="cursor-pointer border border-graphite px-5 py-2.5 text-sm font-semibold transition-colors hover:bg-graphite hover:text-paper" />
        </div>
      </section>
    </div>
  );
}
