// app/api/restore/anonymous/result/[jobId]/route.ts
// ----------------------------------------------------------------------------
// Serves a finished anonymous restoration when the in-memory store driver is
// active (single-instance / self-hosted / local development). With the Supabase
// driver the result lives in object storage and the client is given that URL
// directly, so this route is simply unused.
//
// Access control: the requester must present the signed anonymous cookie that
// owns the job. An unknown or mismatched identity gets a flat 404 — we never
// confirm that someone else's job exists.
// ----------------------------------------------------------------------------
import { NextResponse, type NextRequest } from "next/server";
import { getAnonStore } from "@/lib/anon/store";
import { resolveAnonIdentity } from "@/lib/anon/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ jobId: string }> },
): Promise<NextResponse> {
  const { jobId } = await params;

  if (!/^[a-f0-9]{40}$/.test(jobId)) {
    return new NextResponse(null, { status: 404 });
  }

  const identity = resolveAnonIdentity(request);
  if (!identity) return new NextResponse(null, { status: 404 });

  const store = getAnonStore();
  if (!store.readResult) return new NextResponse(null, { status: 404 });

  const job = await store.getJob(jobId).catch(() => null);
  if (!job || job.anonId !== identity.anonId || job.status !== "succeeded") {
    return new NextResponse(null, { status: 404 });
  }

  const result = await store.readResult(jobId);
  if (!result) return new NextResponse(null, { status: 404 });

  return new NextResponse(new Uint8Array(result.body), {
    status: 200,
    headers: {
      "Content-Type": result.contentType,
      "Content-Length": String(result.body.byteLength),
      "Content-Disposition": `inline; filename="phixl-restored-${jobId.slice(0, 8)}.png"`,
      "Cache-Control": "private, max-age=3600",
    },
  });
}
