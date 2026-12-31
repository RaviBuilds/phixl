import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import ImageUpload from "@/components/ImageUpload";
import BuyCreditsButton from "@/components/BuyCreditsButton";
import Kicker from "@/components/marketing/Kicker";
import { PACKS, usd } from "@/lib/site";

export const metadata: Metadata = {
  title: "Restore a photo",
  robots: { index: false, follow: false },
};

// restorePhoto runs the whole model chain inside this route's server action.
export const maxDuration = 300;

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, credits, paid_credits")
    .eq("id", user.id)
    .single();

  const credits = profile?.credits ?? 0;
  const free = Math.max(0, credits - (profile?.paid_credits ?? 0));
  const firstName = (profile?.full_name ?? "").trim().split(/\s+/)[0];

  return (
    <div>
      <div className="grid gap-6 border-b border-graphite pb-8 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-8">
          <Kicker>AI restoration</Kicker>
          <h1 className="mt-5 font-display text-[clamp(2.4rem,5vw,4rem)] leading-[0.98] tracking-[-0.02em]">
            {firstName ? <>Hello, {firstName}. </> : null}
            <em className="text-oxblood">Which photograph today?</em>
          </h1>
        </div>
        <p className="text-sm leading-relaxed text-graphite-soft lg:col-span-4 lg:text-right">
          {credits === 0
            ? "You have no credits left."
            : free > 0
              ? `${credits} ${credits === 1 ? "credit" : "credits"}. The next ${free === 1 ? "restoration uses a free credit" : `${free} use free credits`} and will carry a watermark.`
              : `${credits} paid ${credits === 1 ? "credit" : "credits"}. Results have no watermark.`}
        </p>
      </div>

      <div className="mt-10">
        {credits > 0 ? (
          <ImageUpload />
        ) : (
          <div className="border border-dashed border-graphite/40 px-6 py-16 text-center">
            <h2 className="font-display text-4xl">Out of credits.</h2>
            <p className="mx-auto mt-3 max-w-md text-graphite-soft">
              Buy a pack to keep restoring. Credits never expire and results have no watermark.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              {PACKS.map((p) => (
                <BuyCreditsButton key={p.id} packageId={p.id} label={`${p.credits} credits · ${usd(p.priceUsd)}`} />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
