// lib/anon/rateLimit.ts
// ----------------------------------------------------------------------------
// Burst protection for the anonymous endpoint.
//
// Deliberately dependency-free: a fixed-window counter held in process memory.
// This is the FIRST of several layers (it stops hammering and double-submits);
// the durable daily quota in lib/anon/store.ts is what actually caps spend.
//
// Limitation: process-local. On a multi-instance deployment the effective
// burst allowance is `limit x instances`. If a shared limiter (Upstash/Redis)
// is added later, only this file needs to change.
// ----------------------------------------------------------------------------

interface Window {
  count: number;
  resetAt: number;
}

const BUCKET_KEY = Symbol.for("phixl.anon.rateLimit");

function buckets(): Map<string, Window> {
  const globalScope = globalThis as Record<symbol, unknown>;
  if (!globalScope[BUCKET_KEY]) globalScope[BUCKET_KEY] = new Map();
  return globalScope[BUCKET_KEY] as Map<string, Window>;
}

export interface RateLimitResult {
  allowed: boolean;
  /** Seconds until the window resets (for Retry-After). */
  retryAfterSeconds: number;
  remaining: number;
}

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs = 60_000,
): RateLimitResult {
  const store = buckets();
  const now = Date.now();

  // Opportunistic cleanup so the map cannot grow unbounded.
  if (store.size > 5_000) {
    for (const [k, v] of store) if (v.resetAt <= now) store.delete(k);
  }

  const current = store.get(key);
  if (!current || current.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return {
      allowed: limit > 0,
      retryAfterSeconds: Math.ceil(windowMs / 1000),
      remaining: Math.max(0, limit - 1),
    };
  }

  current.count += 1;
  const allowed = current.count <= limit;
  return {
    allowed,
    retryAfterSeconds: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    remaining: Math.max(0, limit - current.count),
  };
}
