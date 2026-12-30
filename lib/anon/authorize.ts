// lib/anon/authorize.ts
// ----------------------------------------------------------------------------
// THE authorization boundary for anonymous AI spend.
//
// The browser never decides whether an anonymous visitor may consume AI
// compute. Every path into the Replicate pipeline for a visitor without an
// account goes through canUseFreeRestoration() first, and the allowance is
// reserved (pre-charged) before any model is started so that concurrent
// requests cannot both slip through.
// ----------------------------------------------------------------------------
import { getAnonConfig, type AnonConfig } from "@/lib/anon/config";
import { getAnonStore, type AnonStore } from "@/lib/anon/store";
import type { AnonIdentity } from "@/lib/anon/session";

/** Stable, non-leaky codes. Safe to send to the browser and to map to copy. */
export type AnonDenyCode =
  | "ANONYMOUS_DISABLED"
  | "AI_UNAVAILABLE"
  | "NOT_CONFIGURED"
  | "GLOBAL_LIMIT_REACHED"
  | "FREE_LIMIT_REACHED"
  | "JOB_IN_PROGRESS"
  | "SERVICE_UNAVAILABLE";

export type AnonAuthorization =
  | { allowed: true; remaining: number }
  | {
      allowed: false;
      code: AnonDenyCode;
      /** Seconds until the allowance is expected to reset. */
      retryAfterSeconds?: number;
      /** Set for JOB_IN_PROGRESS so the client can resume polling. */
      activeJobId?: string;
    };

function windowStart(windowHours: number): Date {
  return new Date(Date.now() - windowHours * 60 * 60 * 1000);
}

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/**
 * Global budget gate: caps total anonymous generations across ALL visitors so
 * a swarm of fresh identities (new cookies, rotating IPs) cannot run up an
 * unbounded Replicate bill. Returns a deny result when either the rolling
 * hourly or daily cap is already met, otherwise null.
 *
 * Throws on a store failure — the caller treats that as fail-closed.
 */
async function checkGlobalBudget(
  store: AnonStore,
  cfg: AnonConfig,
): Promise<Extract<AnonAuthorization, { allowed: false }> | null> {
  const now = Date.now();

  if (cfg.globalHourlyLimit > 0) {
    const hourly = await store.countGlobalUsage(new Date(now - HOUR_MS));
    if (hourly >= cfg.globalHourlyLimit) {
      return {
        allowed: false,
        code: "GLOBAL_LIMIT_REACHED",
        retryAfterSeconds: 3600,
      };
    }
  }

  if (cfg.globalDailyLimit > 0) {
    const daily = await store.countGlobalUsage(new Date(now - DAY_MS));
    if (daily >= cfg.globalDailyLimit) {
      return {
        allowed: false,
        code: "GLOBAL_LIMIT_REACHED",
        retryAfterSeconds: 3600,
      };
    }
  }

  return null;
}

/**
 * Re-verify the global caps AFTER a reservation is recorded (the reservation is
 * now counted). Uses strict `>` because our own row is included: being exactly
 * at the cap means we took the last legitimate slot. Returns true when this
 * reservation tipped a cap over and must be rolled back.
 *
 * Throws on a store failure — the caller treats that as fail-closed.
 */
export async function globalBudgetExceededAfterReserve(
  store: AnonStore,
  cfg: AnonConfig,
): Promise<boolean> {
  const now = Date.now();
  const [hourly, daily] = await Promise.all([
    cfg.globalHourlyLimit > 0
      ? store.countGlobalUsage(new Date(now - HOUR_MS))
      : Promise.resolve(0),
    cfg.globalDailyLimit > 0
      ? store.countGlobalUsage(new Date(now - DAY_MS))
      : Promise.resolve(0),
  ]);

  return (
    (cfg.globalHourlyLimit > 0 && hourly > cfg.globalHourlyLimit) ||
    (cfg.globalDailyLimit > 0 && daily > cfg.globalDailyLimit)
  );
}

/**
 * Decide whether this anonymous identity may start a free restoration.
 * Fails CLOSED: any infrastructure problem denies the request rather than
 * handing out uncounted AI runs.
 */
export async function canUseFreeRestoration(
  identity: AnonIdentity,
): Promise<AnonAuthorization> {
  const cfg = getAnonConfig();

  if (cfg.killSwitch) return { allowed: false, code: "AI_UNAVAILABLE" };
  if (!cfg.enabled) return { allowed: false, code: "ANONYMOUS_DISABLED" };
  if (cfg.freeLimit <= 0) return { allowed: false, code: "ANONYMOUS_DISABLED" };
  if (!process.env.REPLICATE_API_TOKEN) {
    console.error("[anon] REPLICATE_API_TOKEN is not configured.");
    return { allowed: false, code: "AI_UNAVAILABLE" };
  }

  const store = getAnonStore();

  try {
    // GLOBAL budget FIRST: the cap that bounds total anonymous Replicate spend
    // across every visitor, independent of any single identity. Checked before
    // the per-identity quota and before any model is started. A store error
    // here propagates to the catch below and fails CLOSED.
    const globalDenied = await checkGlobalBudget(store, cfg);
    if (globalDenied) return globalDenied;

    // One in-flight generation per identity: blocks page-retry storms and
    // parallel submissions from the same visitor.
    const active = await store.findActiveJob(
      identity.anonId,
      new Date(Date.now() - cfg.jobStaleMs),
    );
    if (active) {
      return {
        allowed: false,
        code: "JOB_IN_PROGRESS",
        activeJobId: active.id,
      };
    }

    const used = await store.countUsage(
      { anonId: identity.anonId, ipHash: identity.ipHash },
      windowStart(cfg.windowHours),
    );

    if (used >= cfg.freeLimit) {
      return {
        allowed: false,
        code: "FREE_LIMIT_REACHED",
        retryAfterSeconds: Math.round(cfg.windowHours * 3600),
      };
    }

    return { allowed: true, remaining: cfg.freeLimit - used };
  } catch (error) {
    // Missing migration, network failure, etc. Never fail open.
    console.error(
      "[anon] usage store unavailable:",
      error instanceof Error ? error.message : error,
    );
    return { allowed: false, code: "SERVICE_UNAVAILABLE" };
  }
}

/** Remaining free restorations for this identity (0 when the feature is off). */
export async function getFreeRestorationsRemaining(
  identity: AnonIdentity,
): Promise<number> {
  const cfg = getAnonConfig();
  if (!cfg.enabled || cfg.killSwitch) return 0;

  try {
    const used = await getAnonStore().countUsage(
      { anonId: identity.anonId, ipHash: identity.ipHash },
      windowStart(cfg.windowHours),
    );
    return Math.max(0, cfg.freeLimit - used);
  } catch {
    return 0;
  }
}
