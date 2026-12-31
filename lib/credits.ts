// lib/credits.ts
// ----------------------------------------------------------------------------
// Thin, typed wrapper over the atomic SQL functions in
// supabase/migrations/20261230_secure_credit_core.sql.
//
// The browser can never reach these: the functions are executable by the
// service role only. All balance changes happen inside Postgres, so two
// concurrent runs cannot both spend the same credit and a refund can only be
// applied once.
// ----------------------------------------------------------------------------
import { getSupabaseAdmin } from "@/lib/supabase/admin";

export type ReserveResult =
  | { ok: true; jobId: string; watermark: boolean; creditKind: "free" | "paid" }
  | { ok: false; reason: "insufficient_credits" | "too_many_jobs" | "error" };

export async function reserveJob(userId: string): Promise<ReserveResult> {
  const { data, error } = await getSupabaseAdmin().rpc("reserve_job", {
    p_user_id: userId,
  });

  if (error) {
    if (error.message.includes("insufficient_credits")) {
      return { ok: false, reason: "insufficient_credits" };
    }
    if (error.message.includes("too_many_jobs")) {
      return { ok: false, reason: "too_many_jobs" };
    }
    console.error("[credits] reserve_job failed:", error.message);
    return { ok: false, reason: "error" };
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row?.job_id) return { ok: false, reason: "error" };

  return {
    ok: true,
    jobId: row.job_id as string,
    watermark: Boolean(row.watermark),
    creditKind: row.credit_kind === "paid" ? "paid" : "free",
  };
}

/** Give the reserved credit back. Safe to call repeatedly: only the first counts. */
export async function refundJob(jobId: string, reason: string): Promise<void> {
  const { error } = await getSupabaseAdmin().rpc("refund_job", {
    p_job_id: jobId,
    p_error: reason.slice(0, 500),
  });
  if (error) {
    // The daily sweep will still refund this job; log loudly so it is visible.
    console.error(`[credits] refund_job(${jobId}) failed:`, error.message);
  }
}

export async function settleJob(
  jobId: string,
  userId: string,
  resultPath: string,
): Promise<boolean> {
  const { data, error } = await getSupabaseAdmin().rpc("settle_job", {
    p_job_id: jobId,
    p_user_id: userId,
    p_result_path: resultPath,
  });
  if (error) {
    console.error(`[credits] settle_job(${jobId}) failed:`, error.message);
    return false;
  }
  return data === true;
}
