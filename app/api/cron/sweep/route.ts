// app/api/cron/sweep/route.ts
// ----------------------------------------------------------------------------
// Daily housekeeping, triggered by Vercel Cron (see vercel.json). Protected by
// CRON_SECRET: Vercel sends `Authorization: Bearer <CRON_SECRET>`.
//
//   1. Refund jobs that were reserved but never finished (crashed/timed out).
//   2. Delete original uploads older than 24 h that were never processed.
// ----------------------------------------------------------------------------
import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorised(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = req.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET(req: Request) {
  if (!authorised(req)) return new NextResponse("Unauthorized", { status: 401 });

  const admin = getSupabaseAdmin();

  const { data: refunded, error: sweepError } = await admin.rpc("sweep_stale_jobs", {
    p_older: "15 minutes",
  });
  if (sweepError) console.error("[cron] sweep_stale_jobs failed:", sweepError.message);

  let deletedOriginals = 0;
  const { data: stale, error: staleError } = await admin.rpc("stale_original_uploads", {
    p_older: "24 hours",
  });
  if (staleError) {
    console.error("[cron] stale_original_uploads failed:", staleError.message);
  } else if (Array.isArray(stale) && stale.length > 0) {
    const names = stale.map((r: { name: string }) => r.name);
    const { error } = await admin.storage.from("restoration_images").remove(names);
    if (error) console.error("[cron] could not delete stale originals:", error.message);
    else deletedOriginals = names.length;
  }

  return NextResponse.json({
    ok: true,
    refundedJobs: typeof refunded === "number" ? refunded : 0,
    deletedOriginals,
  });
}
