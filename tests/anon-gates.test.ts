// tests/anon-gates.test.ts
// ----------------------------------------------------------------------------
// Focused production-gate tests for the anonymous free restoration feature.
//
// Scope (deliberately small — this is not the place for a full suite):
//   * global hourly cap blocks and does NOT consume individual quota
//   * global daily cap blocks
//   * a request under both caps is allowed
//   * reserve-then-verify global re-check uses strict ">" semantics
//   * Turnstile is fail-closed in production and enforced when configured
//   * the route never triggers Replicate before the gates pass (source order)
//
// Run:  npx tsx --test tests/anon-gates.test.ts
// Uses the in-memory store driver — no Supabase or Replicate credentials.
// ----------------------------------------------------------------------------

// Must be set BEFORE the store module decides on a driver.
process.env.ANON_STORE_DRIVER = "memory";
process.env.ANON_SESSION_SECRET = "test-secret-0123456789abcdef";

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

import {
  canUseFreeRestoration,
  globalBudgetExceededAfterReserve,
} from "@/lib/anon/authorize";
import { getAnonStore } from "@/lib/anon/store";
import { getAnonConfig } from "@/lib/anon/config";
import { verifyTurnstile } from "@/lib/anon/turnstile";
import type { AnonIdentity } from "@/lib/anon/session";

const store = getAnonStore();

function resetStore(): void {
  const state = (globalThis as Record<symbol, unknown>)[
    Symbol.for("phixl.anon.memoryStore")
  ] as
    | { usage: Map<string, unknown>; jobs: Map<string, unknown>; results: Map<string, unknown> }
    | undefined;
  state?.usage.clear();
  state?.jobs.clear();
  state?.results.clear();
}

function identity(anonId: string, ipHash = `${anonId}-ip`): AnonIdentity {
  return { anonId, ipHash, ip: "203.0.113.7", isNewSession: false };
}

async function seedGlobalUsage(n: number): Promise<void> {
  for (let i = 0; i < n; i++) {
    await store.reserveUsage({
      jobId: `seed-${i}-${Math.random().toString(36).slice(2)}`,
      anonId: `seed-anon-${i}`,
      ipHash: `seed-ip-${i}`,
    });
  }
}

function setLimits(opts: {
  hourly: number;
  daily: number;
  free?: number;
}): void {
  process.env.ANONYMOUS_GLOBAL_HOURLY_LIMIT = String(opts.hourly);
  process.env.ANONYMOUS_GLOBAL_DAILY_LIMIT = String(opts.daily);
  process.env.ANONYMOUS_FREE_LIMIT = String(opts.free ?? 1);
  process.env.ANONYMOUS_FREE_ENABLED = "true";
  process.env.AI_GENERATION_KILL_SWITCH = "false";
  process.env.REPLICATE_API_TOKEN = "test-token";
}

test("config exposes the required global defaults (hourly 20 / daily 100)", () => {
  delete process.env.ANONYMOUS_GLOBAL_HOURLY_LIMIT;
  delete process.env.ANONYMOUS_GLOBAL_DAILY_LIMIT;
  const cfg = getAnonConfig();
  assert.equal(cfg.globalHourlyLimit, 20);
  assert.equal(cfg.globalDailyLimit, 100);
});

test("global HOURLY cap blocks a fresh identity and does NOT consume its quota", async () => {
  resetStore();
  setLimits({ hourly: 2, daily: 100 });
  await seedGlobalUsage(2); // hit the hourly cap globally

  const who = identity("fresh-user-hourly");
  const res = await canUseFreeRestoration(who);

  assert.equal(res.allowed, false);
  assert.equal(res.allowed === false && res.code, "GLOBAL_LIMIT_REACHED");

  // Individual quota untouched — the denial happened before any reservation.
  const used = await store.countUsage(
    { anonId: who.anonId, ipHash: who.ipHash },
    new Date(Date.now() - 24 * 3600 * 1000),
  );
  assert.equal(used, 0);
});

test("global DAILY cap blocks even when the hourly cap has room", async () => {
  resetStore();
  setLimits({ hourly: 100, daily: 3 });
  await seedGlobalUsage(3);

  const res = await canUseFreeRestoration(identity("fresh-user-daily"));
  assert.equal(res.allowed, false);
  assert.equal(res.allowed === false && res.code, "GLOBAL_LIMIT_REACHED");
});

test("a request under both global caps is allowed", async () => {
  resetStore();
  setLimits({ hourly: 20, daily: 100 });
  await seedGlobalUsage(5);

  const res = await canUseFreeRestoration(identity("fresh-user-ok"));
  assert.equal(res.allowed, true);
});

test("global cap of 0 disables that cap", async () => {
  resetStore();
  setLimits({ hourly: 0, daily: 0 });
  await seedGlobalUsage(50);

  const res = await canUseFreeRestoration(identity("fresh-user-nocap"));
  assert.equal(res.allowed, true);
});

test("globalBudgetExceededAfterReserve uses strict '>' (== cap is allowed)", async () => {
  const cfg = { globalHourlyLimit: 2, globalDailyLimit: 100 } as ReturnType<
    typeof getAnonConfig
  >;

  resetStore();
  await seedGlobalUsage(2); // exactly at the cap — our own reservation counted
  assert.equal(await globalBudgetExceededAfterReserve(store, cfg), false);

  resetStore();
  await seedGlobalUsage(3); // over the cap
  assert.equal(await globalBudgetExceededAfterReserve(store, cfg), true);
});

test("Turnstile: unset secret is skipped in dev, misconfigured in production", async () => {
  const prevEnv = process.env.NODE_ENV;
  const prevSecret = process.env.TURNSTILE_SECRET_KEY;
  delete process.env.TURNSTILE_SECRET_KEY;

  try {
    (process.env as Record<string, string>).NODE_ENV = "development";
    assert.equal(await verifyTurnstile("anything", null), "skipped");

    (process.env as Record<string, string>).NODE_ENV = "production";
    assert.equal(await verifyTurnstile("anything", null), "misconfigured");
    // Even with a token present, production without a secret is fail-closed.
    assert.equal(await verifyTurnstile(null, null), "misconfigured");
  } finally {
    (process.env as Record<string, string>).NODE_ENV = prevEnv ?? "test";
    if (prevSecret !== undefined) process.env.TURNSTILE_SECRET_KEY = prevSecret;
  }
});

test("Turnstile: configured secret rejects a missing token", async () => {
  const prevSecret = process.env.TURNSTILE_SECRET_KEY;
  process.env.TURNSTILE_SECRET_KEY = "test-secret";
  try {
    assert.equal(await verifyTurnstile(null, null), "missing");
    assert.equal(await verifyTurnstile("", null), "missing");
  } finally {
    if (prevSecret === undefined) delete process.env.TURNSTILE_SECRET_KEY;
    else process.env.TURNSTILE_SECRET_KEY = prevSecret;
  }
});

test("route: Replicate is only triggered AFTER all gates pass (source order)", () => {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const routeSrc = readFileSync(
    path.join(here, "..", "app", "api", "restore", "anonymous", "route.ts"),
    "utf8",
  );

  const iTurnstile = routeSrc.indexOf("verifyTurnstile(");
  const iGuard = routeSrc.indexOf("guardAnonymousImage(");
  const iAuthorize = routeSrc.indexOf("canUseFreeRestoration(");
  const iClaim = routeSrc.indexOf("store.claimJob(");
  const iReserve = routeSrc.indexOf("reserveUsage(");
  const iGlobalReverify = routeSrc.indexOf("globalBudgetExceededAfterReserve(");
  const iAfter = routeSrc.indexOf("after(async");
  const iRun = routeSrc.indexOf("runAnonymousRestoration(");

  for (const [name, idx] of Object.entries({
    iTurnstile,
    iGuard,
    iAuthorize,
    iClaim,
    iReserve,
    iGlobalReverify,
    iAfter,
    iRun,
  })) {
    assert.ok(idx > -1, `expected to find ${name} in the route source`);
  }

  // Gate chain must precede the model trigger.
  assert.ok(iTurnstile < iGuard, "Turnstile before image guard");
  assert.ok(iGuard < iAuthorize, "image guard before authorization");
  assert.ok(iAuthorize < iClaim, "authorization before job claim");
  assert.ok(iClaim < iReserve, "job claim before reserve");
  assert.ok(iReserve < iGlobalReverify, "reserve before global re-verify");
  assert.ok(
    iGlobalReverify < iAfter,
    "global re-verify before the deferred worker",
  );
  assert.ok(iAfter < iRun, "runAnonymousRestoration only inside after()");
});
