// app/api/restore/anonymous/route.ts
// ----------------------------------------------------------------------------
// Anonymous (no account) free restoration.
//
//   POST  -> validate, authorize, claim a job, start the pipeline
//   GET   -> poll job status (survives a page refresh)
//
// Protection layers, in the order they are applied:
//   1. Global AI kill switch + feature flag            (env)
//   2. Signed anonymous session cookie                 (lib/anon/session)
//   3. Per-IP burst rate limit                         (lib/anon/rateLimit)
//   4. Signed-in users are redirected to the paid flow (no free-credit leak)
//   5. Cloudflare Turnstile                            (lib/anon/turnstile)
//   6. File size / type / dimension / bomb guards       (lib/anon/imageGuard)
//   7. Global anonymous budget, fail-closed             (lib/anon/authorize)
//   8. Durable rolling-window quota, fail-closed        (lib/anon/authorize)
//   9. Idempotent job claim (one job per user action)   (lib/anon/store)
//  10. Reserve-then-verify (individual + global) before any model starts
//
// The browser never decides whether AI compute may be spent, and the Replicate
// token stays server-side. Errors are returned as stable codes only — no
// provider, database or infrastructure detail is leaked.
// ----------------------------------------------------------------------------
import { NextResponse, after, type NextRequest } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { getAnonConfig } from "@/lib/anon/config";
import { deriveJobId } from "@/lib/anon/crypto";
import { guardAnonymousImage, toDataUri } from "@/lib/anon/imageGuard";
import { checkRateLimit } from "@/lib/anon/rateLimit";
import {
  persistAnonIdentity,
  resolveAnonIdentity,
  type AnonIdentity,
} from "@/lib/anon/session";
import {
  canUseFreeRestoration,
  globalBudgetExceededAfterReserve,
} from "@/lib/anon/authorize";
import { getAnonStore } from "@/lib/anon/store";
import { messageFor } from "@/lib/anon/messages";
import { verifyTurnstile } from "@/lib/anon/turnstile";
import { runAnonymousRestoration } from "@/lib/anon/runJob";

// sharp + the polling pipeline need the Node.js runtime.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// The chained models are slow; give the platform the longest window it allows.
export const maxDuration = 300;

const REQUEST_ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;

interface ErrorBody {
  code: string;
  message: string;
  retryAfterSeconds?: number;
  jobId?: string;
}

function fail(
  status: number,
  body: ErrorBody,
  identity?: AnonIdentity | null,
): NextResponse {
  const response = NextResponse.json(body, { status });
  if (body.retryAfterSeconds) {
    response.headers.set("Retry-After", String(body.retryAfterSeconds));
  }
  if (identity) persistAnonIdentity(response, identity);
  return response;
}

/** User-facing copy for every failure code lives in lib/anon/messages.ts. */

// ---------------------------------------------------------------------------
// POST — start a restoration
// ---------------------------------------------------------------------------
export async function POST(request: NextRequest): Promise<NextResponse> {
  const cfg = getAnonConfig();

  // 1. Kill switch / feature flag — cheapest possible rejection.
  if (cfg.killSwitch) {
    return fail(503, {
      code: "AI_UNAVAILABLE",
      message: messageFor("AI_UNAVAILABLE"),
    });
  }
  if (!cfg.enabled || cfg.freeLimit <= 0) {
    return fail(403, {
      code: "ANONYMOUS_DISABLED",
      message: messageFor("ANONYMOUS_DISABLED"),
    });
  }

  // 2. Signed anonymous identity. Without a secret we refuse to run rather
  //    than hand out untracked AI compute.
  const identity = resolveAnonIdentity(request);
  if (!identity) {
    console.error(
      "[anon] ANON_SESSION_SECRET (or SUPABASE_SERVICE_ROLE_KEY) is not set; " +
        "anonymous restoration refused.",
    );
    return fail(503, {
      code: "NOT_CONFIGURED",
      message: messageFor("NOT_CONFIGURED"),
    });
  }

  // 3. Burst limit per IP.
  const burst = checkRateLimit(
    `anon-start:${identity.ipHash}`,
    cfg.requestsPerMinute,
  );
  if (!burst.allowed) {
    return fail(
      429,
      {
        code: "RATE_LIMITED",
        message: messageFor("RATE_LIMITED"),
        retryAfterSeconds: burst.retryAfterSeconds,
      },
      identity,
    );
  }

  // 4. Signed-in visitors must use their credits, not the anonymous allowance.
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      return fail(
        409,
        { code: "AUTHENTICATED", message: messageFor("AUTHENTICATED") },
        identity,
      );
    }
  } catch {
    // An auth lookup failure must not block anonymous use.
  }

  // 5. Parse the multipart body.
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail(
      400,
      { code: "BAD_REQUEST", message: messageFor("BAD_REQUEST") },
      identity,
    );
  }

  const file = form.get("file");
  const requestId = form.get("requestId");
  const turnstileToken = form.get("turnstileToken");

  if (!(file instanceof Blob) || file.size === 0) {
    return fail(
      400,
      { code: "MISSING_FILE", message: messageFor("MISSING_FILE") },
      identity,
    );
  }
  if (typeof requestId !== "string" || !REQUEST_ID_PATTERN.test(requestId)) {
    return fail(
      400,
      { code: "BAD_REQUEST", message: messageFor("BAD_REQUEST") },
      identity,
    );
  }
  // Cheap pre-decode size check.
  if (file.size > cfg.maxFileBytes) {
    return fail(
      413,
      {
        code: "FILE_TOO_LARGE",
        message: `That file is over the ${Math.round(
          cfg.maxFileBytes / (1024 * 1024),
        )}MB limit for free restorations.`,
      },
      identity,
    );
  }

  // 6. Turnstile. Fail-closed in production even if the secret is missing.
  const turnstile = await verifyTurnstile(
    typeof turnstileToken === "string" ? turnstileToken : null,
    identity.ip,
  );
  if (turnstile === "misconfigured") {
    return fail(
      503,
      { code: "AI_UNAVAILABLE", message: messageFor("AI_UNAVAILABLE") },
      identity,
    );
  }
  if (turnstile === "missing") {
    return fail(
      400,
      {
        code: "TURNSTILE_REQUIRED",
        message: messageFor("TURNSTILE_REQUIRED"),
      },
      identity,
    );
  }
  if (turnstile === "failed") {
    return fail(
      403,
      { code: "TURNSTILE_FAILED", message: messageFor("TURNSTILE_FAILED") },
      identity,
    );
  }

  // 7. Validate + sanitise the image BEFORE any quota is spent.
  const guarded = await guardAnonymousImage(
    await file.arrayBuffer(),
    file.type || undefined,
    cfg,
  );
  if (!guarded.ok) {
    const status = guarded.code === "FILE_TOO_LARGE" ? 413 : 400;
    return fail(
      status,
      { code: guarded.code, message: messageFor(guarded.code) },
      identity,
    );
  }

  const store = getAnonStore();
  const jobId = deriveJobId(identity.anonId, requestId);

  // 8. Idempotent replay check, BEFORE authorization.
  //    A double-click, a retried fetch or a resubmitted form derives the same
  //    job id and must simply receive the status of the job it already created
  //    — never a second generation and never a confusing "already running"
  //    error for its own job.
  let replay;
  try {
    replay = await store.getJob(jobId);
  } catch (error) {
    console.error(
      "[anon] job lookup failed:",
      error instanceof Error ? error.message : error,
    );
    return fail(
      503,
      {
        code: "SERVICE_UNAVAILABLE",
        message: messageFor("SERVICE_UNAVAILABLE"),
      },
      identity,
    );
  }

  if (replay && replay.anonId === identity.anonId) {
    const response = NextResponse.json(
      {
        jobId,
        status: replay.status,
        resultUrl: replay.status === "succeeded" ? replay.resultUrl : null,
        duplicate: true,
      },
      { status: 200 },
    );
    persistAnonIdentity(response, identity);
    return response;
  }

  // 9. Authorization — the single decision point for anonymous AI spend.
  const authorization = await canUseFreeRestoration(identity);
  if (!authorization.allowed) {
    const status =
      authorization.code === "FREE_LIMIT_REACHED"
        ? 429
        : authorization.code === "GLOBAL_LIMIT_REACHED"
          ? 429
          : authorization.code === "JOB_IN_PROGRESS"
            ? 409
            : authorization.code === "ANONYMOUS_DISABLED"
              ? 403
              : 503;
    return fail(
      status,
      {
        code: authorization.code,
        message: messageFor(authorization.code),
        retryAfterSeconds: authorization.retryAfterSeconds,
        jobId: authorization.activeJobId,
      },
      identity,
    );
  }

  // 10. Claim the job. The primary key makes this atomic, so two racing
  //     requests that survived the replay check cannot both start work.
  let claim;
  try {
    claim = await store.claimJob({
      jobId,
      anonId: identity.anonId,
      ipHash: identity.ipHash,
    });
  } catch (error) {
    console.error(
      "[anon] job claim failed:",
      error instanceof Error ? error.message : error,
    );
    return fail(
      503,
      {
        code: "SERVICE_UNAVAILABLE",
        message: messageFor("SERVICE_UNAVAILABLE"),
      },
      identity,
    );
  }

  if (!claim.claimed) {
    const existing = claim.existing;
    const response = NextResponse.json(
      {
        jobId,
        status: existing?.status ?? "processing",
        resultUrl: existing?.resultUrl ?? null,
        duplicate: true,
      },
      { status: 200 },
    );
    persistAnonIdentity(response, identity);
    return response;
  }

  // 11. Reserve (pre-charge) the allowance, then re-verify. Reserving before
  //     the models start means two racing requests cannot both get a free run;
  //     the loser is rolled back immediately. A genuine pipeline failure also
  //     releases the reservation (see runAnonymousRestoration).
  try {
    await store.reserveUsage({
      jobId,
      anonId: identity.anonId,
      ipHash: identity.ipHash,
    });

    const used = await store.countUsage(
      { anonId: identity.anonId, ipHash: identity.ipHash },
      new Date(Date.now() - cfg.windowHours * 3600 * 1000),
    );
    if (used > cfg.freeLimit) {
      await store.releaseUsage(jobId);
      await store.updateJob(jobId, {
        status: "failed",
        errorCode: "FREE_LIMIT_REACHED",
      });
      return fail(
        429,
        {
          code: "FREE_LIMIT_REACHED",
          message: messageFor("FREE_LIMIT_REACHED"),
          retryAfterSeconds: Math.round(cfg.windowHours * 3600),
        },
        identity,
      );
    }

    // Global budget re-verify: two racing requests can both pass the pre-check
    // in canUseFreeRestoration, so confirm the caps still hold now that this
    // reservation is counted. Roll back the loser rather than let it spend.
    if (await globalBudgetExceededAfterReserve(store, cfg)) {
      await store.releaseUsage(jobId);
      await store.updateJob(jobId, {
        status: "failed",
        errorCode: "GLOBAL_LIMIT_REACHED",
      });
      return fail(
        429,
        {
          code: "GLOBAL_LIMIT_REACHED",
          message: messageFor("GLOBAL_LIMIT_REACHED"),
          retryAfterSeconds: 3600,
        },
        identity,
      );
    }
  } catch (error) {
    console.error(
      "[anon] usage reservation failed:",
      error instanceof Error ? error.message : error,
    );
    await store
      .updateJob(jobId, { status: "failed", errorCode: "SERVICE_UNAVAILABLE" })
      .catch(() => {});
    return fail(
      503,
      {
        code: "SERVICE_UNAVAILABLE",
        message: messageFor("SERVICE_UNAVAILABLE"),
      },
      identity,
    );
  }

  // 12. Run the pipeline after the response is sent, so the browser gets an
  //     immediate job id and can survive a refresh by polling.
  const dataUri = toDataUri(guarded.buffer, guarded.mimeType);
  after(async () => {
    await runAnonymousRestoration({
      jobId,
      imageDataUri: dataUri,
      buffer: guarded.buffer,
    });
  });

  const response = NextResponse.json(
    { jobId, status: "processing", duplicate: false },
    { status: 202 },
  );
  persistAnonIdentity(response, identity);
  return response;
}

// ---------------------------------------------------------------------------
// GET — poll a job. Safe to call after a page refresh.
// ---------------------------------------------------------------------------
export async function GET(request: NextRequest): Promise<NextResponse> {
  const jobId = request.nextUrl.searchParams.get("jobId");
  if (!jobId || !/^[a-f0-9]{40}$/.test(jobId)) {
    return NextResponse.json(
      { code: "BAD_REQUEST", message: messageFor("BAD_REQUEST") },
      { status: 400 },
    );
  }

  const identity = resolveAnonIdentity(request);
  if (!identity) {
    return NextResponse.json(
      { code: "NOT_CONFIGURED", message: messageFor("NOT_CONFIGURED") },
      { status: 503 },
    );
  }

  const cfg = getAnonConfig();
  const store = getAnonStore();

  let job;
  try {
    job = await store.getJob(jobId);
  } catch {
    return NextResponse.json(
      {
        code: "SERVICE_UNAVAILABLE",
        message: messageFor("SERVICE_UNAVAILABLE"),
      },
      { status: 503 },
    );
  }

  // Do not confirm or deny the existence of another visitor's job.
  if (!job || job.anonId !== identity.anonId) {
    return NextResponse.json({ code: "NOT_FOUND" }, { status: 404 });
  }

  // A job still "processing" past the stale window means the worker died
  // (deploy, restart, platform timeout). Report it honestly and refund the
  // allowance instead of leaving the UI spinning forever.
  if (job.status === "processing" && Date.now() - job.createdAt > cfg.jobStaleMs) {
    await store
      .updateJob(jobId, { status: "failed", errorCode: "PROCESSING_TIMEOUT" })
      .catch(() => {});
    await store.releaseUsage(jobId).catch(() => {});
    return NextResponse.json({
      jobId,
      status: "failed",
      code: "PROCESSING_TIMEOUT",
      message: messageFor("PROCESSING_TIMEOUT"),
    });
  }

  if (job.status === "failed") {
    const code = job.errorCode ?? "PROCESSING_FAILED";
    return NextResponse.json({
      jobId,
      status: "failed",
      code,
      message: messageFor(code),
    });
  }

  return NextResponse.json({
    jobId,
    status: job.status,
    resultUrl: job.status === "succeeded" ? job.resultUrl : null,
    watermarked: job.status === "succeeded" ? true : undefined,
  });
}
