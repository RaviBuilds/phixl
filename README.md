# Phixl AI

Photo restoration for old family pictures.

- **Photo Lab** (`/photo-lab`): free, client-only editing (auto-fix, colour, tone, crop, export). The photo is processed in the browser and is never uploaded. A test (`tests/lab-no-network.test.ts`) fails the build if network code appears in the Lab.
- **AI restoration** (`/dashboard`): signed-in users spend credits on a server-side model chain (damage repair, face enhancement, colourisation) running on Replicate.
- **Credits and payments**: Razorpay checkout for two packs (15 for $2.99, 50 for $7.99). New accounts start with 3 free (watermarked) restorations.

## Stack

Next.js 16 (App Router, Turbopack) · React 19 · Tailwind CSS 4 · Supabase (Auth, Postgres, Storage) · Replicate · Razorpay · deployed on Vercel.

> Next.js 16 has breaking changes from earlier versions. Read the guides in `node_modules/next/dist/docs/` before changing framework-level code (see `AGENTS.md`).

## Getting started

```bash
npm install
cp .env.example .env.local   # then fill it in
npm run dev                  # http://localhost:3000
```

Useful scripts: `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`.

You also need to run the SQL in `supabase/migrations/` against your Supabase project (see **Database** below). The marketing pages and the Photo Lab work without any environment variables; sign-in, credits, payments and AI restoration do not.

## How it is organised

```
app/
  (marketing)/   public site, statically rendered (home, photo-lab, pricing, legal, contact)
  (app)/         account pages and dashboard (login, register, password reset, dashboard), rendered per request
  api/           Razorpay webhook, auth callback, cron sweep, optional guest-AI endpoints
actions/         server actions (restore, checkout, delete, auth)
components/
  site/ marketing/   site header/footer and shared editorial pieces
  home/              homepage interactions (loupe, specimen, drop-anywhere)
  auth/ dashboard/   account forms and dashboard navigation
  lab/               Photo Lab UI
lib/
  lab/               pixel operations, worker, handoff (NO network; enforced by a test)
  credits.ts payments.ts safeFetch.ts storagePaths.ts safeRedirect.ts   security-critical helpers (unit tested)
  site.ts            prices and facts shown on the marketing pages
supabase/migrations/ SQL (apply in order)
tests/               node:test suites
```

## Money and credits (how it is kept safe)

All balance changes happen in Postgres through `SECURITY DEFINER` functions that only the server (`service_role`) may call. Browsers can read their own rows but cannot write credits, payments or the ledger.

| Step | Function | Guarantee |
| --- | --- | --- |
| Start a restoration | `reserve_job` | Atomically spends one credit (free credits first) and opens a job. |
| Success | `settle_job` | The credit stays spent. |
| Failure or timeout | `refund_job` / `sweep_stale_jobs` | The credit is returned exactly once. |
| Create checkout | `create_payment_order` | Price and credits come from `credit_packages`, not the browser. |
| Payment captured | `grant_purchase` | Credits are granted once per order, only if amount and currency match. The webhook and the post-checkout verify call the same function. |

The watermark follows the credit used: free credit means watermarked, paid credit means clean.

## Database

Apply, in order, in the Supabase SQL editor (back up first):

1. `supabase/migrations/20261230_secure_credit_core.sql`: ledger, jobs, packs, payments, atomic functions, and write-lockdown on money tables. Safe to re-run.
2. `supabase/migrations/20260930_anonymous_free_restoration.sql`: only if you enable guest AI (`ANONYMOUS_FREE_ENABLED=true`).

Storage buckets used: `restoration_images` (originals, deleted after each run) and `restored_images` (results). The app uses signed URLs everywhere, so both can be private.

## Tests

`npm test` runs everything in `tests/`:

- `credit-core.test.ts` runs the real migration on an in-process Postgres (pglite) and attacks it: replayed purchases, wrong amounts, double refunds, a browser trying to edit credits.
- `security-helpers.test.ts`: Razorpay signatures, webhook parsing, path ownership, result-host allow-list, OAuth redirect validation.
- `lab-ops.test.ts`, `lab-no-network.test.ts`: Photo Lab pixel maths and the "never uploaded" guarantee.
- `anon-gates.test.ts`: guest-AI caps (only relevant if you enable it).

pglite is a single connection, so these tests prove the state machine and permissions, not lock timing under true concurrency.

## Design system

Editorial "archive" look across the whole product: warm paper, a serif display face (Instrument Serif), hairline rules, print-style photo mounts, and one accent colour (oxblood). Tokens live in `app/globals.css` (`paper`, `graphite`, `rule`, `oxblood`, `darkroom`). See `DESIGN.md`.

Things that need your accounts (Supabase, Razorpay, Vercel, Replicate) are listed in `OWNER_TASKS.md`.

## Operations

- Security headers are set in `next.config.ts`. The Content-Security-Policy ships as **Report-Only**; after one real checkout and sign-in with no console violations, rename it to enforce.
- `vercel.json` schedules `/api/cron/sweep` daily (refunds stuck jobs, deletes stale uploads). It needs `CRON_SECRET`.
- Do not run production migrations from CI or an assistant; run them yourself in the Supabase SQL editor.
