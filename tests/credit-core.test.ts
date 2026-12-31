// tests/credit-core.test.ts
// ----------------------------------------------------------------------------
// Runs the REAL migration against an in-process Postgres (pglite) and attacks
// it the way a hostile client or a flaky network would:
//   replayed purchases, wrong amounts, double refunds, refunding a finished job,
//   a browser session trying to edit credits or call the money functions.
//
// Row-level locking is what makes these functions safe under concurrency;
// pglite is a single connection so it cannot interleave transactions. These
// tests therefore prove the state machine and the permissions, not lock timing.
//
// Run:  npm test
// ----------------------------------------------------------------------------
import test, { before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";

const root = process.cwd();
const read = (p: string) => readFileSync(path.join(root, p), "utf8");

const ALICE = "00000000-0000-0000-0000-00000000000a";
const BOB = "00000000-0000-0000-0000-00000000000b";

let db: PGlite;

before(async () => {
  db = new PGlite();
  await db.exec(read("tests/fixtures/legacy-schema.sql"));
  await db.exec(read("supabase/migrations/20261230_secure_credit_core.sql"));
});

beforeEach(async () => {
  await db.exec("reset role");
  await db.exec(`
    truncate public.credit_ledger, public.restoration_jobs, public.payments,
             public.transactions, public.profiles restart identity cascade;
    delete from auth.users;
    insert into auth.users (id) values ('${ALICE}'), ('${BOB}');
    insert into public.profiles (id, credits) values ('${ALICE}', 2), ('${BOB}', 2);
  `);
});

async function profile(id: string) {
  const r = await db.query<{ credits: number; paid_credits: number }>(
    "select credits, paid_credits from public.profiles where id = $1",
    [id],
  );
  return r.rows[0];
}

async function reserve(id: string) {
  const r = await db.query<{
    job_id: string;
    credit_kind: string;
    watermark: boolean;
  }>("select * from public.reserve_job($1)", [id]);
  return r.rows[0];
}

async function order(id: string, orderId: string, pkg: string) {
  await db.query("select public.create_payment_order($1, $2, $3)", [
    orderId,
    id,
    pkg,
  ]);
}

async function grant(orderId: string, payId: string, amt: number, cur = "USD") {
  const r = await db.query<{ grant_purchase: string }>(
    "select public.grant_purchase($1, $2, $3, $4)",
    [orderId, payId, amt, cur],
  );
  return r.rows[0].grant_purchase;
}

async function ledgerSum(id: string) {
  const r = await db.query<{ s: number }>(
    "select coalesce(sum(delta),0)::int as s from public.credit_ledger where user_id = $1",
    [id],
  );
  return r.rows[0].s;
}

// --- reserve ----------------------------------------------------------------

test("reserve spends a free credit first and watermarks the output", async () => {
  const job = await reserve(ALICE);
  assert.equal(job.credit_kind, "free");
  assert.equal(job.watermark, true);
  assert.deepEqual(await profile(ALICE), { credits: 1, paid_credits: 0 });
});

test("reserve refuses when the balance is zero", async () => {
  await reserve(ALICE);
  await reserve(ALICE);
  await assert.rejects(() => reserve(ALICE), /insufficient_credits/);
  assert.equal((await profile(ALICE)).credits, 0);
});

test("a purchased credit removes the watermark only once free credits are gone", async () => {
  await order(ALICE, "order_1", "pack_15");
  assert.equal(await grant("order_1", "pay_1", 299), "granted");
  // 2 free + 15 paid. The first two jobs consume free credits.
  assert.equal((await reserve(ALICE)).watermark, true);
  assert.equal((await reserve(ALICE)).watermark, true);
  const paid = await reserve(ALICE);
  assert.equal(paid.credit_kind, "paid");
  assert.equal(paid.watermark, false);
  assert.deepEqual(await profile(ALICE), { credits: 14, paid_credits: 14 });
});

test("a user cannot hold more than 3 unfinished jobs", async () => {
  await db.query("update public.profiles set credits = 10 where id = $1", [ALICE]);
  await reserve(ALICE);
  await reserve(ALICE);
  await reserve(ALICE);
  await assert.rejects(() => reserve(ALICE), /too_many_jobs/);
});

// --- refund / settle --------------------------------------------------------

test("a failed job is refunded exactly once", async () => {
  const job = await reserve(ALICE);
  const first = await db.query<{ refund_job: boolean }>(
    "select public.refund_job($1, 'boom')",
    [job.job_id],
  );
  const second = await db.query<{ refund_job: boolean }>(
    "select public.refund_job($1, 'boom again')",
    [job.job_id],
  );
  assert.equal(first.rows[0].refund_job, true);
  assert.equal(second.rows[0].refund_job, false);
  assert.equal((await profile(ALICE)).credits, 2);
  assert.equal(await ledgerSum(ALICE), 0 + 0); // reserve(-1) + refund(+1)
});

test("a refunded paid credit stays a paid credit", async () => {
  await db.query("update public.profiles set credits = 1, paid_credits = 1 where id = $1", [ALICE]);
  const job = await reserve(ALICE);
  assert.equal(job.credit_kind, "paid");
  await db.query("select public.refund_job($1)", [job.job_id]);
  assert.deepEqual(await profile(ALICE), { credits: 1, paid_credits: 1 });
});

test("a succeeded job can never be refunded", async () => {
  const job = await reserve(ALICE);
  const ok = await db.query<{ settle_job: boolean }>(
    "select public.settle_job($1, $2, 'u/x.png')",
    [job.job_id, ALICE],
  );
  assert.equal(ok.rows[0].settle_job, true);
  const refund = await db.query<{ refund_job: boolean }>(
    "select public.refund_job($1)",
    [job.job_id],
  );
  assert.equal(refund.rows[0].refund_job, false);
  assert.equal((await profile(ALICE)).credits, 1);
});

test("settle only works for the job's owner", async () => {
  const job = await reserve(ALICE);
  const r = await db.query<{ settle_job: boolean }>(
    "select public.settle_job($1, $2, 'x')",
    [job.job_id, BOB],
  );
  assert.equal(r.rows[0].settle_job, false);
});

test("stale reserved jobs are swept and refunded once", async () => {
  const job = await reserve(ALICE);
  await db.query(
    "update public.restoration_jobs set created_at = now() - interval '1 hour' where id = $1",
    [job.job_id],
  );
  const first = await db.query<{ n: number }>(
    "select public.sweep_stale_jobs(interval '15 minutes') as n",
  );
  const second = await db.query<{ n: number }>(
    "select public.sweep_stale_jobs(interval '15 minutes') as n",
  );
  assert.equal(first.rows[0].n, 1);
  assert.equal(second.rows[0].n, 0);
  assert.equal((await profile(ALICE)).credits, 2);
});

test("fresh jobs are not swept", async () => {
  await reserve(ALICE);
  const r = await db.query<{ n: number }>(
    "select public.sweep_stale_jobs(interval '15 minutes') as n",
  );
  assert.equal(r.rows[0].n, 0);
  assert.equal((await profile(ALICE)).credits, 1);
});

// --- payments ---------------------------------------------------------------

test("a captured payment credits the pack exactly once, however often it replays", async () => {
  await order(ALICE, "order_50", "pack_50");
  assert.equal(await grant("order_50", "pay_a", 799), "granted");
  assert.equal(await grant("order_50", "pay_a", 799), "duplicate");
  assert.equal(await grant("order_50", "pay_a", 799), "duplicate");
  assert.deepEqual(await profile(ALICE), { credits: 52, paid_credits: 50 });
  const tx = await db.query("select * from public.transactions where user_id = $1", [ALICE]);
  assert.equal(tx.rows.length, 1);
});

test("a payment with the wrong amount or currency grants nothing", async () => {
  await order(ALICE, "order_x", "pack_50");
  assert.equal(await grant("order_x", "pay_1", 299), "mismatch");
  assert.equal(await grant("order_x", "pay_1", 799, "INR"), "mismatch");
  assert.equal((await profile(ALICE)).credits, 2);
  // The real, correct payment still works afterwards.
  assert.equal(await grant("order_x", "pay_1", 799), "granted");
});

test("a payment for an order we never created grants nothing", async () => {
  assert.equal(await grant("order_ghost", "pay_9", 299), "unknown_order");
  assert.equal((await profile(ALICE)).credits, 2);
});

test("a second payment id cannot re-use a paid order", async () => {
  await order(ALICE, "order_1", "pack_15");
  await grant("order_1", "pay_1", 299);
  assert.equal(await grant("order_1", "pay_2", 299), "duplicate");
  assert.equal((await profile(ALICE)).credits, 17);
});

test("unknown package ids are rejected when creating an order", async () => {
  await assert.rejects(
    () => order(ALICE, "order_z", "pack_1000000"),
    /unknown_package/,
  );
});

test("the ledger always reconciles with the balance", async () => {
  await order(ALICE, "o1", "pack_15");
  await grant("o1", "p1", 299);
  const a = await reserve(ALICE);
  const b = await reserve(ALICE);
  await db.query("select public.refund_job($1)", [a.job_id]);
  await db.query("select public.settle_job($1, $2, 'p')", [b.job_id, ALICE]);
  const bal = (await profile(ALICE)).credits;
  // The ledger has no backfill row here (profile was inserted after migration),
  // so the base 2 free credits are the only unexplained part.
  assert.equal((await ledgerSum(ALICE)) + 2, bal);
});

// --- a hostile browser session ---------------------------------------------

async function asBrowser(userId: string) {
  await db.exec("reset role");
  await db.exec(`set request.jwt.claim.sub = '${userId}'`);
  await db.exec("set role authenticated");
}

test("a signed-in browser cannot edit its own credits", async () => {
  await asBrowser(ALICE);
  await assert.rejects(
    () => db.query("update public.profiles set credits = 9999 where id = $1", [ALICE]),
    /permission denied/,
  );
  await assert.rejects(
    () => db.query("insert into public.transactions (user_id, credits_added) values ($1, 99)", [ALICE]),
    /permission denied/,
  );
});

test("a signed-in browser cannot call any money function", async () => {
  await asBrowser(ALICE);
  for (const q of [
    ["select public.reserve_job($1)", [ALICE]],
    ["select public.refund_job(gen_random_uuid())", []],
    ["select public.grant_purchase('o','p',299,'USD')", []],
    ["select public.create_payment_order('o', $1, 'pack_15')", [ALICE]],
    ["select public.sweep_stale_jobs()", []],
  ] as const) {
    await assert.rejects(() => db.query(q[0], [...q[1]]), /permission denied/, q[0]);
  }
});

test("anonymous visitors cannot read profiles' money tables", async () => {
  await db.exec("reset role");
  await db.exec("set role anon");
  await assert.rejects(() => db.query("select * from public.credit_ledger"), /permission denied/);
  await assert.rejects(() => db.query("select * from public.payments"), /permission denied/);
});

test("a user can read only their own ledger and jobs", async () => {
  await reserve(ALICE);
  await reserve(BOB);
  await asBrowser(ALICE);
  const ledger = await db.query<{ user_id: string }>("select user_id from public.credit_ledger");
  assert.ok(ledger.rows.length > 0);
  assert.ok(ledger.rows.every((r) => r.user_id === ALICE));
  const jobs = await db.query<{ user_id: string }>("select user_id from public.restoration_jobs");
  assert.ok(jobs.rows.every((r) => r.user_id === ALICE));
});

test("the service role can run the money functions", async () => {
  await db.exec("reset role");
  await db.exec("set role service_role");
  const job = await reserve(ALICE);
  assert.ok(job.job_id);
});

test("the migration is safe to run twice", async () => {
  await db.exec("reset role");
  await db.exec(read("supabase/migrations/20261230_secure_credit_core.sql"));
  const pk = await db.query("select * from public.credit_packages order by sort_order");
  assert.equal(pk.rows.length, 2);
});
