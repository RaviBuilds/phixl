import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import GalleryCard from "@/components/GalleryCard";
import Kicker from "@/components/marketing/Kicker";

export const metadata: Metadata = {
  title: "Gallery",
  robots: { index: false, follow: false },
};

export default async function Gallery() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: rows, error } = await supabase
    .from("restorations")
    .select("id, image_url, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });
  if (error) console.error("[gallery] load failed:", error.message);

  // Short-lived signed links: they work whether the bucket is public or private.
  const signedByPath = new Map<string, string>();
  if (rows && rows.length > 0) {
    const { data: signed } = await getSupabaseAdmin()
      .storage.from("restored_images")
      .createSignedUrls(
        rows.map((r) => r.image_url as string),
        60 * 60,
      );
    for (const entry of signed ?? []) {
      if (entry.path && entry.signedUrl) signedByPath.set(entry.path, entry.signedUrl);
    }
  }

  const items = (rows ?? []).filter((r) => signedByPath.has(r.image_url));

  return (
    <div>
      <div className="flex flex-col justify-between gap-4 border-b border-graphite pb-8 sm:flex-row sm:items-end">
        <div>
          <Kicker>Your gallery</Kicker>
          <h1 className="mt-5 font-display text-[clamp(2.4rem,5vw,4rem)] leading-[0.98] tracking-[-0.02em]">
            Restored photographs
          </h1>
        </div>
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-graphite-faint">
          {items.length} {items.length === 1 ? "print" : "prints"}
        </p>
      </div>

      {items.length === 0 ? (
        <div className="mt-10 border border-dashed border-graphite/40 px-6 py-16 text-center">
          <h2 className="font-display text-4xl">Nothing here yet.</h2>
          <p className="mx-auto mt-3 max-w-md text-graphite-soft">
            Restored photographs appear here, ready to download again whenever you need them.
          </p>
          <Link
            href="/dashboard"
            className="mt-8 inline-block bg-graphite px-7 py-3.5 text-sm font-semibold text-paper transition-colors hover:bg-oxblood"
          >
            Restore your first photo
          </Link>
        </div>
      ) : (
        <ul className="mt-10 grid grid-cols-2 gap-x-5 gap-y-10 md:grid-cols-3 xl:grid-cols-4">
          {items.map((item, i) => (
            <li key={item.id}>
              <GalleryCard
                url={signedByPath.get(item.image_url)!}
                id={item.id}
                index={items.length - i}
                date={new Date(item.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
