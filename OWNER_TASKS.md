# Owner tasks: what Ravi needs to do

All the code is finished and pushed to `bentoc`. What is left needs **your accounts, your money or your judgement**, so it can't be done from code. This document lists every step, in order, with where to click and how to check that it worked.

Time needed: about **1.5–2 hours** for sections 1–6. Sections 7–8 are business and legal decisions you can take over the next few weeks.

---

## 0. Read this first: what happens when this push deploys

`bentoc` is the repository's default branch. If Vercel deploys it automatically, the new code goes live **before** the database has the new tables. Until you finish **section 2** (the database migration):

| Feature | Behaviour before the migration | Money at risk? |
| --- | --- | --- |
| Homepage, Photo Lab, pricing, legal pages | Work normally | No |
| Sign up, log in, password reset | Work normally | No |
| Dashboard credit counter | Shows **0 credits** (it reads a column the migration adds) | No |
| AI restoration | Unavailable ("out of credits" / "couldn't start, you were not charged") | No |
| Buying credits | Shows "That pack is not available." No payment is taken | No |
| Razorpay webhook | Returns an error, so Razorpay keeps retrying for 24 h | See below |

The code fails closed: nobody can be charged without receiving credits, and nobody can use the AI for free.

**One edge case:** if someone paid on the **old** site and its webhook arrives after the new deploy, that payment has no matching order in the new `payments` table, so it is logged but not credited. Check Razorpay → Payments for anything captured around deploy time and add those credits by hand (section 6).

**Recommendation:** do section 2 within an hour of the deploy, or pause automatic deploys first (Vercel → Project → Settings → Git → "Ignored Build Step") and redeploy once the database is ready.

---

## 1. Security: do this today

A file with someone's usernames, passwords and internal hostnames (`public/gautma.txt`) used to be in the repo, and the site served it publicly at `/gautma.txt`. The file is now deleted, but **it is still in git history** (first added in commit `fb1b20c`).

- [ ] **Rotate every credential that was in that file.** Change each password and revoke each key. If they belong to someone else (the name suggests "Gautam"), tell that person.
- [ ] Check whether the repository is public: GitHub → `Ravibuilds/phixl` → Settings → General → Danger Zone → visibility. **If it is or ever was public, treat the credentials as stolen.**
- [ ] Purge the file from history. This rewrites history, so first make sure your laptop and desktop have both pushed everything:
  ```bash
  pip install git-filter-repo
  git clone --mirror git@github.com:Ravibuilds/phixl.git phixl-clean.git
  cd phixl-clean.git
  git filter-repo --invert-paths --path public/gautma.txt --path public/blobalcss.txt
  git push --force --mirror
  ```
  Afterwards, on every machine: delete the old clone and clone again.
- [ ] Optional: ask GitHub Support to clear cached views of the old commits (only needed if the repo was public).

**Done when:** none of the leaked passwords work any more, and `git log --all -- public/gautma.txt` prints nothing in a fresh clone.

---

## 2. Supabase database (required for restoration and payments)

Dashboard: https://supabase.com/dashboard → your project.

- [ ] **Back up first.** Database → Backups → confirm there is a backup from today (paid plans), or run `pg_dump` with your connection string.
- [ ] **Run the migration.** SQL Editor → New query → paste the whole of `supabase/migrations/20261230_secure_credit_core.sql` → Run. It is safe to run twice.
- [ ] **Check that it worked.** Run each line and compare:
  ```sql
  select id, credits, amount_minor, currency from credit_packages order by sort_order;
  -- expect: pack_15 | 15 | 299 | USD   and   pack_50 | 50 | 799 | USD

  select count(*) from credit_ledger where reason = 'backfill';
  -- expect: one row per user who had credits

  select proname from pg_proc where proname in
    ('reserve_job','settle_job','refund_job','sweep_stale_jobs','create_payment_order','grant_purchase');
  -- expect: 6 rows
  ```
- [ ] **Check that browsers can't change credits.** Table Editor → `profiles` → the RLS policies should allow users to **read** only their own row. The migration already removed browser write access; this confirms that no old policy re-allows it.
- [ ] **Check that new accounts get 3 free credits** (the site promises this). Create a test account, then look at its row in `profiles`: `credits` should be `3`. If a sign-up trigger sets another number, change the trigger, or tell me and I'll change the number in `lib/site.ts`.
- [ ] **Login redirect URLs.** Authentication → URL Configuration:
  - Site URL: `https://www.phixl.online`
  - Redirect URLs: add `https://www.phixl.online/api/auth/callback` and `http://localhost:3000/api/auth/callback`
- [ ] **Email confirmation.** Authentication → Providers → Email → turn on **Confirm email**. This stops people from creating throwaway accounts to farm free credits.
- [ ] **Custom email sender.** Authentication → Emails → SMTP Settings. Supabase's built-in sender only sends a few emails per hour, so password resets and confirmations will silently fail once you have traffic. Use Resend, Postmark or Amazon SES (all have free tiers).
- [ ] *Recommended:* Storage → `restoration_images` and `restored_images` → make both **private**. The app already uses temporary signed links, so nothing breaks.
- [ ] *Optional:* Authentication → Attack Protection → CAPTCHA → Cloudflare Turnstile.

**Done when:** all three SQL checks match and the test account shows 3 credits.

---

## 3. Vercel (hosting)

Dashboard: https://vercel.com → project → **Settings → Environment Variables** (scope: Production, plus Preview if you use it).

| Variable | Required | Where to get it |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase → Project Settings → API → Project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes | Supabase → Project Settings → API keys → publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Supabase → API keys → **service_role** (secret; never put it in browser code) |
| `REPLICATE_API_TOKEN` | Yes | https://replicate.com/account/api-tokens |
| `RAZORPAY_KEY_ID` | Yes | Razorpay → Account & Settings → API Keys |
| `RAZORPAY_KEY_SECRET` | Yes | Same place (shown once when you generate the key) |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | Yes | Same value as `RAZORPAY_KEY_ID` |
| `RAZORPAY_WEBHOOK_SECRET` | Yes | The secret you type when creating the webhook (section 4) |
| `NEXT_PUBLIC_SITE_URL` | Yes | `https://www.phixl.online` (no trailing slash) |
| `CRON_SECRET` | Yes | Generate one: `openssl rand -hex 32` |
| `NEXT_PUBLIC_GA_ID` | Optional | Google Analytics 4 measurement ID (`G-…`). Loads only after a visitor accepts analytics |
| `ANONYMOUS_FREE_ENABLED` | Leave `false` | Set `true` only if you want to pay for AI runs by people without accounts |
| `AI_TELEMETRY` | Leave `false` | `true` adds extra paid model calls to every restoration, for quality logging |

Then:

- [ ] **Redeploy** after changing variables (Deployments → ⋯ → Redeploy). Variables only apply to new deployments.
- [ ] **Function duration.** One AI restoration runs inside a single request and can take up to ~3 minutes. Settings → Functions: make sure the maximum duration allows **300 seconds** (Fluid Compute on, or the Pro plan).
- [ ] **Domains.** Settings → Domains: `www.phixl.online` is primary and `phixl.online` redirects to it.
- [ ] **Cron job.** Settings → Cron Jobs: `/api/cron/sweep` should be listed, daily at 03:17 UTC. It refunds stuck restorations and deletes abandoned uploads.

**Done when:** opening `https://www.phixl.online/api/cron/sweep` in a browser shows **Unauthorized**, which proves the endpoint is protected.

---

## 4. Razorpay (payments)

Dashboard: https://dashboard.razorpay.com

- [ ] **Webhook.** Account & Settings → Webhooks → Add New Webhook:
  - URL: `https://www.phixl.online/api/webhook/razorpay`
  - Secret: a long random string; put the same value in `RAZORPAY_WEBHOOK_SECRET` in Vercel
  - Active events: tick **only `payment.captured`**
- [ ] **Remove the old webhook**, or untick `order.paid` on it. Handling both events for one payment is how customers used to get double credits.
- [ ] **International payments.** Account & Settings → International Payments → make sure they are enabled. Prices are in **USD**.
- [ ] **Test mode run-through.** Switch to Test Mode, put the test keys in a Vercel *Preview* deployment, and buy both packs with Razorpay's test card. Credits should appear a few seconds after the popup closes.
- [ ] Switch back to Live keys for Production.

**Done when:** a test purchase of the 15 pack adds exactly 15 credits, and Razorpay → Webhooks shows the delivery with response `200`.

---

## 5. Replicate (AI models)

Dashboard: https://replicate.com/account

- [ ] Billing → set a **monthly spend limit** (for example $25 to start) and an email alert at 50%.
- [ ] After about 20 real restorations, note the average cost per restoration under Billing → Usage. It decides whether $0.16–$0.20 per photo is the right price.

---

## 6. After the first real deploy: check it end to end (about 20 minutes)

- [ ] **Sign up** with a new email → confirm it → you land on the dashboard showing **3 credits**.
- [ ] **Restore** a damaged photo. The result appears in 1–3 minutes, has a **watermark** (free credit), and the counter drops to **2**.
- [ ] **Gallery** shows it; **Download** and **Delete** work.
- [ ] **Buy** the 15 pack with a real card (you can refund yourself in Razorpay afterwards). The counter shows 17, and the next restoration has **no watermark**.
- [ ] **Photo Lab:** on the homepage, drop a photo → it opens in the Lab → Auto-fix → Download. Then "Restore this photo with AI" → sign up → the photo waits on the dashboard.
- [ ] **Password reset:** Log in → Forgot your password → the email arrives → setting a new password works.
- [ ] **Security headers:** open the browser console on the homepage, login, dashboard and during checkout. If there are **no** `Content-Security-Policy` warnings, open `next.config.ts`, rename `Content-Security-Policy-Report-Only` to `Content-Security-Policy`, commit and push. If there are warnings, send them to me.
- [ ] **Speed:** run https://pagespeed.web.dev on the homepage (mobile and desktop) and send me the result. Local measurements were unreliable on the build machine. Accessibility, best practices and SEO already scored 100 locally.
- [ ] **Search:** Google Search Console → add the property → Sitemaps → submit `https://www.phixl.online/sitemap.xml`.

### Giving someone credits by hand (support cases)

Supabase → SQL Editor. Replace the email and the amount:
```sql
-- adds 15 PAID (watermark-free) credits and records it in the ledger
with u as (select id from auth.users where email = 'customer@example.com')
update profiles p set credits = credits + 15, paid_credits = paid_credits + 15
from u where p.id = u.id
returning p.id, p.credits, p.paid_credits;

insert into credit_ledger (user_id, delta, kind, reason, idempotency_key, balance_after)
select id, 15, 'paid', 'adjustment', 'manual:' || gen_random_uuid(), (select credits from profiles where id = auth.users.id)
from auth.users where email = 'customer@example.com';
```

### If something goes badly wrong

- **Turn off AI spend immediately:** Replicate → API tokens → revoke the token. Restorations then fail and refund themselves.
- **Go back to the previous site:** Vercel → Deployments → pick the deployment before this one → ⋯ → **Instant Rollback**. The database changes are additive, so the old site loads, but two things break: its restoration code can no longer deduct credits (browsers lost write access, so restorations become free), and its webhook ignores pack sizes. Use rollback only for minutes, with the Replicate token revoked, and roll forward again as soon as possible.

---

## 7. Decisions and legal (not blocking launch, but don't ignore them)

- [ ] **Face-model licence.** CodeFormer, the model that rebuilds faces, is published under the S-Lab License 1.0, which allows **non-commercial** use. Either email the authors (Shangchen Zhou, NTU S-Lab) for commercial permission, or ask me to switch to a commercially licensed face model. This is the biggest legal risk in the product.
- [ ] **Photo rights.** The homepage uses `public/img1.jpg`, `img2.jpg` and `old-img1…4.jpg`. Confirm you have the right to use them commercially. Better still, replace them with real Phixl restorations of photos whose owners agreed in writing.
- [ ] **Tax.** Before advertising in the UK or EU, ask a chartered accountant about GST/VAT on digital services sold abroad from India, and whether a merchant of record (Paddle, Lemon Squeezy) would be simpler than Razorpay for those countries.
- [ ] **Privacy policy.** The new text describes what the code really does. Have someone qualified review it for GDPR (EU/UK) and India's DPDP Act.
- [ ] **Account deletion.** The privacy page tells people to email you to delete their account. When a request arrives: Supabase → Authentication → Users → delete the user (this removes their rows), and delete their folder in both storage buckets.

---

## 8. Later (nice to have)

- [ ] Replace the sample photos with 6–10 real before/after restorations, each with written permission.
- [ ] Collect 3–5 genuine customer quotes (with permission) for the homepage.
- [ ] Decide whether to keep the unused `processed_webhooks` table (harmless) or drop it.
- [ ] Update npm when convenient (`npm i -g npm@latest`) and run `npx update-browserslist-db@latest`.

---

## Where things are, for reference

| What | Where |
| --- | --- |
| Database changes | `supabase/migrations/20261230_secure_credit_core.sql` |
| All environment variables, explained | `.env.example` |
| Prices shown on the site | `lib/site.ts` (must match the `credit_packages` table) |
| Security headers | `next.config.ts` |
| Daily clean-up schedule | `vercel.json` |
| How the code is organised | `README.md` |
| Design rules | `DESIGN.md` |
| Original audit and strategy | `PHIXL_AI_COMPREHENSIVE_AUDIT.md`, `PHIXL_AI_STRATEGIC_PRODUCT_AND_GROWTH_BLUEPRINT.md` |
| Run the tests | `npm test` (56 tests, including attacks on the credit system) |
