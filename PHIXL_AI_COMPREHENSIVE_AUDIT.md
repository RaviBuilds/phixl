# Phixl AI â€” Comprehensive Product, Technical Architecture & Business Audit

| | |
|---|---|
| **Repository** | `phixl-ai` (remote: `github.com/RaviBuilds/phixl`) |
| **Audit type** | Read-only static code review of the working tree |
| **Production site** | https://www.phixl.online (not accessed; see Â§19) |
| **Last commit reviewed** | `cea3820 polished` plus uncommitted working-tree changes |
| **Scope rule** | No application code, config, dependency, database or deployment was changed by this audit. The only file created is this report. |

> **Evidence labels used throughout**
> - **[V] Verified** â€” read directly in a source file (path/function cited).
> - **[I] Inferred** â€” a logical consequence of verified code, but not executed.
> - **[A] Assumption** â€” not provable from the repository.
> - **[R] Recommendation** â€” a suggestion, not a finding.
> - **[U] Unknown** â€” cannot be determined from the repo; listed in Â§19.
>
> Secrets: `.env.local` was inspected for **variable names only**. No key values are reproduced here. One file that contains plaintext credentials was found (Â§12, finding SEC-01); its contents are deliberately not quoted.

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Current Technical Architecture](#2-current-technical-architecture)
3. [Complete Feature Inventory](#3-complete-feature-inventory)
4. [Website Route and User Journey Map](#4-website-route-and-user-journey-map)
5. [Homepage and Design Assessment](#5-homepage-and-design-assessment)
6. [Authentication Assessment](#6-authentication-assessment)
7. [Image Processing Architecture](#7-image-processing-architecture)
8. [AI API and Infrastructure Cost Analysis](#8-ai-api-and-infrastructure-cost-analysis)
9. [Database and Storage Assessment](#9-database-and-storage-assessment)
10. [Credit and Payment System Assessment](#10-credit-and-payment-system-assessment)
11. [SEO and Discoverability Assessment](#11-seo-and-discoverability-assessment)
12. [Performance and Security Assessment](#12-performance-and-security-assessment)
13. [Free Guest Experience Feasibility](#13-free-guest-experience-feasibility)
14. [Premium Feature Opportunities](#14-premium-feature-opportunities)
15. [First-Time Visitor Conversion Strategy](#15-first-time-visitor-conversion-strategy)
16. [Product Positioning Assessment](#16-product-positioning-assessment)
17. [Technical Debt and Risks](#17-technical-debt-and-risks)
18. [Prioritized Improvement Roadmap](#18-prioritized-improvement-roadmap)
19. [Missing Information and Further Investigation](#19-missing-information-and-further-investigation)
20. [Final Recommendations](#20-final-recommendations)

Appendix A â€” [Evidence index](#appendix-a--evidence-index)

---

## 1. Executive Summary

Phixl AI is a small, working Next.js 16 / Supabase / Replicate / Razorpay application. A logged-in user uploads one image, a **four-model Replicate pipeline** runs from the browser through server actions, the result is stored in Supabase Storage, and the user can see it in a gallery. Credits are sold in one pack ($2.99 for 15 credits) through Razorpay. The visual design of the landing page is competent and consistent.

The product works end to end for the happy path **[V]**. It is not yet safe to scale or to open to anonymous traffic, because the credit and cost controls are enforced mostly in the browser.

### Key findings (highest impact first)

| # | Finding | Evidence | Severity |
|---|---|---|---|
| 1 | **Plaintext credentials file is publicly served and committed to git.** `public/gautma.txt` contains what appear to be usernames/passwords and internal hostnames for an unrelated system. Anything in `public/` is downloadable at `/gautma.txt`. It has been in git history since commit `fb1b20c`. | `public/gautma.txt`; `git ls-files public` | **Critical** |
| 2 | **Anyone logged in (or possibly not) can run Replicate models at the owner's expense.** `startAIPrediction` has no authentication check, no credit check, and accepts an arbitrary model name and input. The credit is deducted in a *different* action that the client may simply skip. | `actions/restoreAction.ts` â†’ `startAIPrediction` | **Critical** |
| 3 | **Unlimited free credits.** `refundCredit()` adds one credit for any authenticated caller with no verification that a job failed. It can be called repeatedly. | `actions/restoreAction.ts` â†’ `refundCredit` | **Critical** |
| 4 | **Watermark bypass and arbitrary server-side fetch.** `finalizeRestoration(url, userId, isPro)` trusts all three values from the browser: a caller can pass `isPro=true`, any `userId`, and any URL that the server will fetch. | `actions/restoreAction.ts` â†’ `finalizeRestoration` | **High** |
| 5 | **Payment webhook is not idempotent and handles two events for one payment.** It credits on both `payment.captured` and `order.paid`, with no check for an existing `razorpay_order_id`/payment ID, and returns HTTP 400 on internal errors (which triggers retries). Duplicate credits are plausible. | `app/api/webhook/razorpay/route.ts` | **High** |
| 6 | **Automatic refund on failure almost certainly never fires.** `RestoreButton` tests `loadingText.includes("Phase")` using a stale React closure value (`""` at click time). Failed jobs therefore keep the credit deducted. | `components/RestoreButton.tsx` ~L233 | **High** (customer harm + refund-policy conflict) |
| 7 | **Privacy claims on the homepage are contradicted by the code.** Marketing says "Originals never stored", "Auto-Deleted", "automatically deleted shortly after your session". No deletion/cleanup code exists; originals go to a bucket and are never removed, and the delete action only removes the restored file. | `components/Banner.tsx`, `FAQ.tsx`, `WhyChoose.tsx` vs `actions/deleteImageAction.ts` | **High** (legal/trust) |
| 8 | **Every call-to-action leads to `/login`; there is no pre-login product experience.** Banner CTA, all three pricing buttons and the navbar route to login. | `components/Banner.tsx`, `Plans.tsx`, `Navbar.tsx` | High (conversion) |
| 9 | **Pricing page shows plans that cannot be bought.** Only "15 credits / $2.99" is purchasable (`createRazorPayOrder` is hard-coded to 299). "The Archive â€“ 50 credits â€“ $7.99" has no checkout. "Free Trial" is shown as lacking "Artifact-Free Quality", but free and paid runs use the identical pipeline; only the watermark differs. | `actions/razorpayCheckout.ts`, `components/Plans.tsx` | Medium-High |
| 10 | **Sitemap lists two URLs that do not exist** (`/pricing`, `/refunds`) and uses a different host (`phixl.online`) than `metadataBase` (`www.phixl.online`). No structured data. Only one canonical. | `app/sitemap.ts`, `app/layout.tsx` | Medium |

### What is working **[V]**
Email/password and Google sign-in; middleware-protected dashboard; credit display; 4-phase AI pipeline with progress UI; watermark for non-pro; before/after slider on result; gallery with delete; Razorpay checkout + signed webhook; transactions list with client-side PDF invoice; legal pages; contact form (Web3Forms + hCaptcha); Google Analytics.

### What is missing **[V]**
Rate limiting, CAPTCHA on signup/restore, server-side file validation, a jobs table, idempotent payments, retention/cleanup, password reset page, error/404 pages, security headers, structured data, testimonials/social proof, consent banner, email system beyond Supabase Auth defaults, any guest tool.

### Recommended direction
1. **Fix the five cost/credit holes first (Â§18 Phase 1).** They are small code changes and remove the risk of unbounded spend. Do this **before** any guest feature is launched.
2. Rotate anything referenced in `public/gautma.txt`, delete the file, and purge it from git history.
3. Add a **browser-only free tool** (resize, brightness/contrast, sharpen, before/after, download) on the homepage. It costs nothing per use and gives first-time visitors something to do before signing up.
4. Keep AI restoration behind sign-up and credits; allow **one** free AI preview per verified account with a watermark and a lower-cost model chain.

---

## 2. Current Technical Architecture

### 2.1 Stack (verified from `package.json` and installed `node_modules`)

| Layer | Technology | Version | Evidence |
|---|---|---|---|
| Framework | Next.js (App Router, Turbopack) | **16.2.3** | `package.json`, `node_modules/next/package.json` |
| UI library | React / React DOM | 19.2.4 | `package.json` |
| Language | TypeScript (`strict: true`) | ^5 | `tsconfig.json` |
| Styling | Tailwind CSS v4 via `@tailwindcss/postcss`; theme tokens in `app/globals.css` (`@theme`) | 4.2.2 | `postcss.config.mjs`, `globals.css` |
| UI primitives | In-house: `components/ui/{Button,GlassCard,Section,SectionHeading,Eyebrow,AmbientGlow}.tsx`; `utils/cn.ts` | â€” | |
| Icons | `lucide-react` | 1.7.0 | |
| Carousel | `swiper` (dynamic import, `ssr:false`) | 12.1.2 | `components/HowItWorks.tsx` |
| Compare slider | `react-compare-slider` | 4.0.0 | `ImageUpload.tsx` |
| Upload | `react-dropzone` | ^15 | `ImageUpload.tsx` |
| Animation | `gsap` 3.14.2 â€” **declared but no imports found** (unused) | | grep over `app/ components/ actions/ utils/` |
| Auth | Supabase Auth via `@supabase/ssr` 0.9.0 / `@supabase/supabase-js` 2.100.0 (email+password, Google OAuth) | | `utils/supabase/*`, `LoginForm.tsx` |
| Database | Supabase Postgres (tables referenced: `profiles`, `restorations`, `transactions`) | | `actions/*`, `app/dashboard/*` |
| Object storage | Supabase Storage buckets `restoration_images` (originals) and `restored_images` (results) | | `restoreAction.ts` |
| Image processing | `sharp` 0.34.5 (server) | | `restoreAction.ts` |
| AI provider | Replicate (`replicate` 1.4.0) | | `restoreAction.ts` |
| Payments | Razorpay (`razorpay` 2.9.6; checkout.js loaded on click) | | `razorpayCheckout.ts`, `BuyCreditsButton.tsx` |
| PDF | `jspdf` 4.2.1 + `jspdf-autotable` 5.0.7 (client-side invoices) | | `DownloadInvoiceBtn.tsx` |
| Analytics | Google Analytics via `@next/third-parties` 16.2.4 (ID `G-3TSK31Y119` hard-coded) | | `app/layout.tsx` |
| Contact form | Web3Forms + hCaptcha | | `app/contact/page.tsx` |
| Hosting | **[U]** README says Vercel; no `vercel.json`/`Dockerfile`. `next.config.ts` sets `output: "standalone"`, which is a self-host/Docker output mode. | | |
| Middleware | `middleware.ts` (Next 16 prints a deprecation notice: file convention renamed to `proxy`) | | |
| Fonts | Geist via `next/font/google` | | `layout.tsx` |

**Documentation drift [V]:** `README.md` says "Next.js 15", names a `restoreImage` server action that no longer exists, and lists "GFPGAN / CodeFormer". The current code runs four different models (Â§7).

### 2.2 Environment variables referenced (names only)
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_SECRET_KEY`, `DB_PASSWORD`, `REPLICATE_API_TOKEN`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `NEXT_PUBLIC_RAZORPAY_KEY_ID`, `NEXT_PUBLIC_SITE_URL`.
`.env.local` is git-ignored (`.gitignore: .env*`) and not tracked **[V]**. `SUPABASE_SECRET_KEY` and `DB_PASSWORD` are not referenced in code and look unneeded **[V]**.

### 2.3 High-level architecture

```mermaid
flowchart LR
  subgraph Browser
    U[Visitor / User]
    RB[RestoreButton.tsx<br/>orchestrates 4 phases]
    RZ[Razorpay checkout.js]
  end

  subgraph Next["Next.js 16 app (Server Components + Server Actions)"]
    MW[middleware.ts<br/>guards /dashboard only]
    LAY[app/layout.tsx<br/>getUser on every page]
    SA[actions/restoreAction.ts<br/>initializePipeline / startAIPrediction /<br/>checkPredictionStatus / finalizeRestoration / refundCredit]
    PAY[actions/razorpayCheckout.ts<br/>createRazorPayOrder]
    WH[/api/webhook/razorpay<br/>service-role client/]
    CB[/api/auth/callback<br/>OAuth code exchange/]
  end

  subgraph Supabase
    AUTH[(Auth)]
    DB[(Postgres:<br/>profiles, restorations, transactions)]
    ST1[(Storage: restoration_images)]
    ST2[(Storage: restored_images)]
  end

  REP[Replicate API<br/>4 models]
  RPAY[Razorpay]
  GA[Google Analytics]

  U --> MW --> LAY
  U -->|upload original, direct from browser| ST1
  RB --> SA
  SA --> AUTH
  SA --> DB
  SA -->|public URL of original| REP
  REP -->|result URL| SA
  SA -->|sharp: PNG + watermark| ST2
  SA --> DB
  U --> RZ
  PAY --> RPAY
  RPAY -->|signed webhook| WH --> DB
  U --> CB --> AUTH
  U --> GA
```

### 2.4 Rendering model
- `app/layout.tsx` is an **async server component that calls `supabase.auth.getUser()`** and passes `user` to the client `Navbar`. Every page, including legal pages and the homepage, therefore performs a Supabase Auth network call per request and cannot be statically rendered or CDN-cached **[V/I]**.
- Marketing sections (`Banner`, `HowItWorks`, `WhyChoose`, `Plans`, `FAQ`) are server components except where interaction is needed (`ImageReveal`, `FAQ` accordion, `ImageSwiper`). 14 of 21 files in `components/` are `"use client"`.
- Dashboard pages are server components that check the user again and redirect to `/login`.

---

## 3. Complete Feature Inventory

Status key: **Working** (implemented, no defect found), **Partial**, **Broken/Risky**, **Missing**.

| Area | Feature | Status | Evidence / notes |
|---|---|---|---|
| Auth | Email + password sign-up | Working / Partial | `actions/registerAction.ts`. Errors swallowed by empty `catch`; stray `console.log`s. Email verification behaviour **[U]** (Supabase dashboard setting). |
| Auth | Email + password login | Working | `actions/loginAction.ts`; redirects to `/dashboard`. Raw Supabase error text shown. |
| Auth | Google OAuth | Working | `LoginForm.tsx`, `SignupForm.tsx`, `app/api/auth/callback/route.ts` |
| Auth | Logout | Working | `actions/logoutAction.ts` â†’ `/` |
| Auth | Password reset / forgot password | **Missing** | No route or action. |
| Auth | Account deletion | **Missing** | No action found in `actions/`. |
| Auth | Guest sessions | **Missing** | |
| Restoration | Upload (JPG/PNG/WebP, â‰¤5 MB) | Working (client-only validation) | `ImageUpload.tsx` `useDropzone` |
| Restoration | Scratch/damage repair | Working via Replicate | `microsoft/bringing-old-photos-back-to-life` |
| Restoration | Face restoration | Working via Replicate | `sczhou/codeformer`, fidelity 0.3, upscale 2 |
| Restoration | Colorization | Working via Replicate, **always applied** | `piddnad/ddcolor` â€” no option to skip, so colour photos are also run through it **[V]** |
| Restoration | Upscale | Working via Replicate | `nightmareai/real-esrgan` scale 4, face_enhance |
| Restoration | Watermark for free users | **Risky** | `finalizeRestoration` via `sharp.composite`; trusts client `isPro` |
| Restoration | Before/after compare | Working | `react-compare-slider` in `ImageUpload.tsx` |
| Restoration | Download | Working | `handleDownload` fetches the public URL and saves a blob |
| Restoration | Retry on 429 | Working | `executeWithRetry` in `RestoreButton.tsx` |
| Restoration | Auto-refund on failure | **Broken** | stale closure, Â§10 |
| Restoration | Batch / multiple images | Missing | one file at a time |
| Restoration | Job history / resumable jobs | **Missing** | No jobs table; whole orchestration lives in the browser tab |
| Account | Dashboard (credits, plan) | Working | `app/dashboard/page.tsx` |
| Account | Gallery + delete | Working (partial) | `gallery/page.tsx`, `deleteImageAction.ts`; deletes result only, not the original |
| Account | Profile + transactions + invoice PDF | Working | `profile/page.tsx`, `DownloadInvoiceBtn.tsx` (client-generated; not a tax invoice) |
| Payments | Buy 15 credits, $2.99 | Working | `createRazorPayOrder` (`amount: 299`, `USD`) |
| Payments | 50-credit pack / other packs | **Missing** | shown on `Plans.tsx` only |
| Payments | Webhook credit grant | **Risky** | Â§10 |
| Payments | Subscriptions | Missing (not advertised) | |
| Marketing | Hero, how it works, features, pricing, FAQ | Working | Â§5 |
| Marketing | Testimonials / reviews / social proof | **Missing** | |
| Marketing | Blog / landing pages per keyword | **Missing** | |
| Trust | Terms, Privacy, Refund, Contact | Working | `app/terms`, `privacy`, `refund-policy`, `contact` |
| Trust | Cookie / analytics consent | Missing | GA loads unconditionally |
| SEO | Metadata, OG, Twitter, robots, sitemap, manifest | Partial | Â§11 |
| Ops | Error/404/loading pages | Partial | only `app/dashboard/loading.tsx`; no `not-found.tsx`/`error.tsx` |
| Ops | Tests, CI, monitoring | Missing | none in repo |
| Moderation | "Deepfake technically restricted" (claimed in `utils/content.ts`) | **Not implemented** | No moderation/classification code exists |

---

## 4. Website Route and User Journey Map

### 4.1 Route inventory

Derived from the `app/` tree **[V]**. "Auth" shows whether the middleware/page enforces login.

| Route | Purpose | Auth required | Implemented features | Status |
|---|---|---|---|---|
| `/` | Landing page | No | `Banner`, `HowItWorks`, `WhyChoose`, `Plans`, `FAQ`; canonical `/` | Working |
| `/login` | Sign in | No (redirects to `/dashboard` if logged in) | Email/password, Google | Working |
| `/register` | Sign up | No (redirect if logged in) | Email/password + confirm, Google | Working; not noindex |
| `/contact` | Support form | No | Web3Forms + hCaptcha | Working |
| `/terms`, `/privacy`, `/refund-policy` | Legal | No | Static copy | Working |
| `/dashboard` | Restore workspace | **Yes** (middleware + page check) | Credits, plan, `ImageUpload`; zero credits â†’ buy prompt | Working |
| `/dashboard/gallery` | Result history | **Yes** | Grid, delete, zoom | Working |
| `/dashboard/profile` | Profile, plan, transactions, invoices | **Yes** | | Working |
| `/api/auth/callback` (GET) | OAuth code exchange; honours `?next=` | No | `exchangeCodeForSession` | Working; `next` not validated (SEC-10) |
| `/api/webhook/razorpay` (POST) | Payment webhook | No (HMAC signature) | Credit grant, `transactions` insert | Risky (SEC-06) |
| `/sitemap.xml`, `/robots.txt`, `/manifest.webmanifest` | Metadata routes | No | | Partial (Â§11) |
| `/pricing` | **Listed in sitemap** | â€” | **Does not exist** | **Broken (404)** |
| `/refunds` | **Listed in sitemap** | â€” | **Does not exist** (real: `/refund-policy`) | **Broken (404)** |
| `/forgot-password`, `/reset-password` | â€” | â€” | Do not exist | Missing |
| `/admin/*` | â€” | â€” | No admin routes | Missing |
| 404 / error pages | â€” | â€” | Default Next pages | Missing custom |

### 4.2 Server actions (callable endpoints in practice)
`initializePipeline`, `startAIPrediction`, `checkPredictionStatus`, `finalizeRestoration`, `refundCredit` (`actions/restoreAction.ts`); `createRazorPayOrder`; `deleteImageAction`; `loginAction`; `registerAction`; `logoutAction`. Only some check authentication (Â§12, table 12.2).

### 4.3 Middleware behaviour **[V]** (`middleware.ts`)
- Runs `supabase.auth.getUser()` on every matched request (all paths except static assets/images and `.svg/.png/.jpg/.jpeg/.gif/.webp`). This includes `/api/webhook/razorpay` and `/api/auth/callback`.
- Only rule: unauthenticated request whose path starts with `/dashboard` â†’ redirect to `/login`. There is no "logged-in user hits `/login`" rule there; that is done in the page.
- No rate limiting, geo, bot or header logic.

### 4.4 Current user journey (homepage â†’ completed restoration)

```mermaid
flowchart TD
  A[Visit /] --> B{Click CTA<br/>'Restore Your First Photo Free'}
  B --> C[/login]
  C -->|no account| D[/register<br/>name, email, password or Google]
  D --> E{Email confirmation<br/>required? UNKNOWN}
  E -->|yes| F[Open email, confirm]
  E -->|no| G
  F --> G[Login]
  C --> G
  G --> H[/dashboard]
  H --> I{credits > 0?}
  I -->|no| J[Buy 15 credits $2.99]
  I -->|yes| K[Drop image JPG/PNG/WebP â‰¤5MB]
  K --> L[Click 'Restore Premium']
  L --> M[Upload original to restoration_images]
  M --> N[initializePipeline: -1 credit]
  N --> O[4 sequential Replicate models<br/>polled every 3s, ~minutes]
  O --> P[finalizeRestoration: PNG + watermark if free]
  P --> Q[Slider preview + Download]
  Q --> R[/dashboard/gallery]
```

**Forced-login points [V]:** Banner CTA, each pricing button (`Plans.tsx` â†’ `/login`), navbar "Login", and `/dashboard*`. The first moment the visitor sees any product output is after: sign-up â†’ (email confirmation?) â†’ login â†’ upload â†’ ~minutes of processing. No output is shown before registration.

**Time to value:** not measured **[U]**; structurally it is the longest possible path.

---

## 5. Homepage and Design Assessment

### 5.1 What exists **[V]**

| Element | Implementation | Observation |
|---|---|---|
| Navbar | `components/Navbar.tsx` â€” logo, anchor links `/#how-it-works`, `/#features`, `/#pricing`, `/#faq`, Login button / user dropdown | Typo "How it workes". Mobile menu is a hamburger overlay. Logo now `logo.webp`. |
| Hero | `components/Banner.tsx` â€” eyebrow "Historical AI Preservation", H1 "Bring Your Family History **Back to Life**", sub-copy, CTA "Restore Your First Photo Free", note "100% Authentic Results. Originals never stored." | Strong emotional headline. Only one H1 on the page. |
| Hero visual | `ImageReveal.tsx` using `public/img1.jpg`, `img2.jpg` (â‰ˆ 510 KB each, both `priority`) | A single before/after is the only product proof. Interactive slider. |
| Trust ribbon | "100% Private â€“ Encrypted & Auto-Deleted", "Artifact-Free", "True Colors" | **Claims not supported by code** (Â§12 SEC-08). |
| How it works | `HowItWorks.tsx` â€” 3 steps + `ImageSwiper` of 4 `old-img*.jpg` samples (autoplay) | Swiper loaded lazily. All 4 swiper slides use the same alt text. |
| Features | `WhyChoose.tsx` â€” 4 cards (artifact-free, accurate colour, privacy, damage repair) | Text-only, no visuals. |
| Pricing | `Plans.tsx` â€” Free Trial $0 / 3; Memory Saver $2.99 / 15; The Archive $7.99 / 50 "Best Value" | All CTAs â†’ `/login`. 50-pack not purchasable. |
| FAQ | `FAQ.tsx` â€” 5 questions, accordion | No `FAQPage` JSON-LD. Q4 claims auto-deletion. |
| Footer | `Footer.tsx` â€” services list (`utils/content.ts`), links, legal links, "Do Not Sell My Personal Information" (`/privacy#ccpa`) | Disclaimer list; services list is keyword text. |
| Testimonials | **None** | |
| Demo | **None** (no interactive tool) | |

### 5.2 Evaluation

| Dimension | Rating | Reasoning |
|---|---|---|
| Visual quality | Good | Dark premium palette, glass cards, ambient glow, consistent tokens (`globals.css`). `DESIGN.md` is a copied Linear style guide, not the Phixl brand **[V]**; the implemented palette (pink/rose) differs from it. |
| Positioning clarity | Good | The H1 and sub-copy say who and what. |
| Trust | **Weak** | No named people, no real customer photos/quotes, no review count, no company/address. Strong privacy claims that code does not back. |
| Engagement | **Weak** | One slider and a text pitch; no way to try it. |
| Conversion path | **Weak** | Every CTA â†’ login; pricing buys nothing from the homepage. |
| Mobile | Likely adequate **[I]** | Responsive Tailwind classes, mobile trust ribbon and mobile nav are present. Not rendered on a device by this audit. |
| Content depth | Thin | No gallery of examples (damage types), no "what to expect", no scanning guide link (only in FAQ). |

### 5.3 Missing elements for a "premium SaaS" feel
Live demo or free tool above the fold; at least 6â€“10 curated before/after examples by damage type; real testimonials with permission; a "how we handle your photos" page that matches actual behaviour; pricing with clear "what you get"; sample output at full resolution; money-back/failed-job guarantee near the CTA; consent-aware analytics; customised 404/500; accessibility pass (focus states exist in FAQ; alt text is generic elsewhere).

---

## 6. Authentication Assessment

| Question | Finding | Evidence |
|---|---|---|
| Can visitors use features without login? | **No.** | `middleware.ts`, all dashboard pages, `initializePipeline` |
| What does the main CTA do? | Goes to `/login` (not `/register`). | `Banner.tsx` |
| Methods | Email+password; Google OAuth (Supabase) | `loginAction`, `registerAction`, `LoginForm` |
| Email verification | **[U]** â€” depends on the Supabase "Confirm email" setting. Code returns "User Created succesfully" without telling the user to check email. | `registerAction.ts` |
| Session management | Supabase SSR cookies; `getUser()` (server-validated, good practice) in middleware and pages | `middleware.ts`, `utils/supabase/server.ts` |
| Protected routes | `/dashboard*` via middleware and per-page `redirect("/login")` | |
| Post-login redirect | Password login â†’ `/dashboard`. OAuth â†’ `/api/auth/callback?next=` defaulting to `/dashboard`; failure â†’ `/?error=auth_failed` (no UI handles it). | `loginAction.ts`, `callback/route.ts` |
| Logout | `signOut` â†’ `/` | `logoutAction.ts` |
| Image ownership | Storage paths prefixed with `user.id` (`${user.id}/${random}.${ext}`); `restorations.user_id`. Enforcement depends on RLS **[U]**. | `RestoreButton.tsx`, `restoreAction.ts` |
| Guest sessions | None. Supabase anonymous sign-in is not used. | |
| Image saving | Automatic for every restoration (no choice). | `finalizeRestoration` |
| Where are 3 free credits granted? | Not in application code. Presumably a DB trigger/default on `profiles` **[U]**. Register page metadata promises "3 free credits". | `app/register/page.tsx` |

### Other observations
- **No password reset** flow exists: users who forget a password have no self-service path **[V]**.
- **No abuse protection on sign-up** (no CAPTCHA, no disposable-email check, no IP limits in code). Each new account gets free full-pipeline runs â†’ farmable **[I]**.
- `registerAction` returns a generic error for all failures, including "user already registered", and an empty `catch {}` swallows exceptions **[V]**.
- The CTA says "Restore Your First Photo Free", but the click lands on a login form rather than a sign-up form **[V]**.
- `/api/auth/callback`: `${origin}${next}` with an unvalidated `next` â€” see SEC-10.

---

## 7. Image Processing Architecture

### 7.1 Code path **[V]**

```mermaid
sequenceDiagram
  participant B as Browser (RestoreButton)
  participant S as Server actions
  participant SB as Supabase
  participant R as Replicate
  B->>SB: upload original (browser client) -> restoration_images/{uid}/{rand}.ext
  B->>S: initializePipeline(path)
  S->>SB: read profiles; credits-1 (non-atomic)
  S-->>B: public URL of original, userId, isPro
  loop 4 phases
    B->>S: startAIPrediction(model, input)
    S->>R: predictions.create
    loop every 3s up to 180s
      B->>S: checkPredictionStatus(id)
      S->>R: predictions.get
    end
  end
  B->>S: finalizeRestoration(url, userId, isPro)
  S->>R: fetch result URL
  S->>S: sharp -> PNG; watermark if !isPro
  S->>SB: upload to restored_images/{uid}/restored-{ts}.png; insert restorations
  S-->>B: public URL
```

### 7.2 Feature table

| Feature | Implementation | Library / API / model | AI required? | Estimated cost | Limitations |
|---|---|---|---|---|---|
| Upload | Browser â†’ Supabase Storage directly (`supabase.storage.from("restoration_images").upload`) | `@supabase/ssr` browser client, `react-dropzone` | No | Storage + egress (Supabase plan **[U]**) | Client-only validation; 5 MB cap and type list enforced only in dropzone; extension from `file.name`; no server check; originals never deleted |
| File validation | `accept` JPEG/PNG/WebP, `maxSize 5 MB` | `react-dropzone` | No | â€” | Bypassable; bucket-level limits **[U]** |
| Preprocessing (compress/resize) | **None** before upload | â€” | â€” | â€” | Large scans (600 DPI, per the FAQ's own advice) exceed 5 MB, forcing users to downsize manually |
| Scratch / damage repair | Replicate prediction, `HR:true, with_scratch:true` | `microsoft/bringing-old-photos-back-to-life:c75db81â€¦` | **Yes** | Per-second GPU billing (not in repo) | Pinned version hash |
| Face restoration | Replicate, `codeformer_fidelity:0.3, upscale:2, face_upsample, background_enhance` | `sczhou/codeformer:7de2ea2â€¦` | **Yes** | same | Low fidelity = stronger reconstruction; can change likeness |
| Colorization | Replicate, default settings | `piddnad/ddcolor:ca494baâ€¦` | **Yes** | same | Always run, including on already-colour photos; no user control |
| Upscale | Replicate, `scale:4, face_enhance:true` | `nightmareai/real-esrgan` (unpinned "latest") | **Yes** | same | Applied on output already upscaled 2Ã— â†’ ~8Ã— total linear scale (**[I]**); very large outputs, possible time-outs/OOM, large PNG storage |
| Output normalisation | `sharp(buffer).png({quality:100, compressionLevel:6})` | `sharp` 0.34.5 | No (server non-AI) | Serverless CPU/memory | `quality` is ignored for lossless PNG; large PNGs |
| Watermark | `sharp(...).composite(watermark.svg at 50% width, centre)` | `sharp`, `public/watermark.svg` | No (server non-AI) | Low | Decision flag `isPro` comes from client |
| Storage of result | `restored_images/{uid}/restored-{Date.now()}.png`, public URL | Supabase Storage | No | Storage grows without bound | Public URLs; no expiry |
| Download | `fetch(publicUrl)` â†’ blob â†’ `<a download>` | Browser | No | Egress | |
| Before/after | `ReactCompareSlider` | `react-compare-slider` | No (browser) | none | Uses local object URL vs result |
| Gallery | Server query + `getPublicUrl` | Supabase | No | | |
| Face/damage detection, auto-crop, EXIF handling, HEIC | **Not implemented** | â€” | â€” | â€” | iPhone HEIC uploads rejected; EXIF rotation not handled |

### 7.3 Classification

| Class | Operations in current code |
|---|---|
| Purely programmatic / browser-side | Dropzone validation, preview (`URL.createObjectURL`), compare slider, blob download, invoice PDF |
| Server-side non-AI | `sharp` PNG normalisation and watermark compositing |
| External AI API dependent | All four restoration phases (Replicate) |
| Paid infrastructure dependent | Replicate GPU time; Supabase Storage/DB/egress; Razorpay fees; hosting |

### 7.4 Observations
- **Orchestration runs in the browser tab.** If the tab closes, loses network or the user navigates away, Replicate keeps billing but no result is saved and no record exists **[V/I]**.
- The pipeline **always** runs scratch + face + colour + 8Ã— upscale regardless of the photo. A colour photo will be recoloured; a photo without scratches still pays for the scratch model. Selective pipelines are the largest cost lever (Â§8, Â§14).
- Three fixed 3-second sleeps are inserted between phases (`sleep(3000)`) to avoid rate limits: +9 s of idle time per job.
- Each phase polls every 3 s through a server action, up to 180 s per phase.
- Replicate output is cast `as string`; models that return arrays/objects would break **[I]** (works today for the pinned set).

---

## 8. AI API and Infrastructure Cost Analysis

### 8.1 Integration register

| Integration | Provider | Purpose | Called from | Auth required? | Consumes credits? | Rate limits / abuse protection | Cost implication |
|---|---|---|---|---|---|---|---|
| AI restoration | Replicate | 4-model pipeline | `startAIPrediction`, `checkPredictionStatus` (`restoreAction.ts`), driven by `RestoreButton.tsx` | **No check inside `startAIPrediction` / `checkPredictionStatus`** | Only if client calls `initializePipeline` first | Client-side 429 retry only. No server limits, no spend cap in code | **Primary variable cost**; unbounded if endpoint abused |
| Storage | Supabase Storage | Originals + results | Browser client (originals); `finalizeRestoration` (results) | Presumably via RLS **[U]** | â€” | Size limits **[U]** | Grows linearly; no cleanup |
| Database / Auth | Supabase | Users, credits, history | everywhere | â€” | â€” | Auth rate limits are Supabase defaults **[U]** | Per-plan; `getUser()` on every request adds Auth load |
| Payments | Razorpay | Credit purchase | `createRazorPayOrder`, webhook | Order requires login; webhook requires HMAC | n/a | Razorpay-side | Payment fees (rate **[U]**) |
| Email (transactional) | Supabase Auth default mailer | Confirm / magic links | implicit | â€” | â€” | Supabase default SMTP limits **[U]** | Free tier mail is heavily limited **[A]** |
| Contact form | Web3Forms | Support mail | `app/contact/page.tsx` | No | â€” | hCaptcha | Free tier limits **[U]** |
| Analytics | Google Analytics | Traffic | `layout.tsx` | No | â€” | â€” | Free |
| Fonts | Google Fonts via `next/font` | Geist | `layout.tsx` | â€” | â€” | self-hosted at build | Free |
| Hosting/CDN | **[U]** (Vercel assumed by README) | Serving, Next image optimisation, server actions, `sharp` | â€” | â€” | â€” | â€” | Function duration/memory of `finalizeRestoration` |
| Cloud processing for non-AI | None | â€” | â€” | â€” | â€” | â€” | â€” |

### 8.2 Cost model (formulas â€” real prices are not in the repo)

Let **C** = actual Replicate cost of one full 4-model run on a typical upload (read it from the Replicate dashboard â†’ Predictions; it is the sum of GPU seconds Ã— per-second rate of each model). **C is unknown to this audit [U]** and no number is invented here.

| Quantity | Formula | Using repo facts |
|---|---|---|
| Revenue per credit, 15-pack | $2.99 / 15 | **$0.199** before payment fees |
| Revenue per credit, 50-pack (not purchasable) | $7.99 / 50 | $0.160 |
| Gross margin per paid credit | $0.199 âˆ’ C âˆ’ payment fee share âˆ’ storage | Positive only if **C < â‰ˆ $0.19** |
| Free-trial exposure per sign-up | 3 Ã— C | Full pipeline, watermark only differs |
| Exposure of abuse via `startAIPrediction` | unbounded (attacker chooses model and input) | No server cap |
| Exposure of `refundCredit` loop | unbounded free runs | |
| Storage per restoration | original (â‰¤5 MB) + result PNG (large, ~8Ã— linear scale) | Never deleted |

[R] Before any further feature work, read last 30 days of Replicate spend Ã· number of `restorations` rows to get real **C**, and compare to paid revenue.

### 8.3 Work that can move out of the paid AI path **[R]**
Resize/downscale before upload; EXIF rotate; brightness/contrast/levels; unsharp-mask; dust/noise light clean-up; sepia/tone adjustment; before/after; compression; format conversion. All feasible in the browser (Â§13). Also: skip colourization when the input is already colour; skip scratch phase for clean images (needs detection, see Â§14); produce a 2Ã— result instead of ~8Ã—.

### 8.4 Suggested protections (all missing today)
Server-side per-user and per-IP rate limits; Replicate account monthly spend cap; Replicate webhooks instead of polling; Cloudflare Turnstile/hCaptcha on sign-up and on first restore; allow-list of model IDs; atomic credit RPC; signed URLs; storage lifecycle rules.

---

## 9. Database and Storage Assessment

**No SQL, migrations or `supabase/` directory exist in the repository [V].** The schema below is **reconstructed from queries in code** and is therefore partial. RLS policies, triggers, indexes and bucket policies **cannot be verified [U]**.

### 9.1 Tables inferred from code

| Table | Columns referenced in code | Used by |
|---|---|---|
| `profiles` | `id` (= auth user id), `credits`, `plan_name`, `full_name` (+ `select("*")`) | `initializePipeline`, `refundCredit`, webhook, dashboard, profile |
| `restorations` | `id`, `user_id`, `image_url` (storage path), `created_at` | `finalizeRestoration`, gallery, `deleteImageAction` |
| `transactions` | `user_id`, `razorpay_order_id`, `amount`, `currency`, `credits_added`, `created_at` | webhook, profile, invoice |
| `auth.users` | managed by Supabase; `full_name` set in `user_metadata` by `signUp` | |

Relationships presumed: `profiles.id â†’ auth.users.id`, `restorations.user_id â†’ auth.users.id`, `transactions.user_id â†’ auth.users.id` **[A]**.

### 9.2 Storage

| Bucket | Content | Access pattern in code | Concern |
|---|---|---|---|
| `restoration_images` | Originals, path `{uid}/{random}.{ext}` | Browser upload; `getPublicUrl` passed to Replicate | Must be public (or Replicate cannot read it) â†’ anyone with the URL can view the original **[I]**. Random 11-ish-char name is hard to guess but not a secret. Never deleted |
| `restored_images` | Results, path `{uid}/restored-{Date.now()}.png` | Server upload; `getPublicUrl` in gallery and result | Public by design. Timestamp-based names are guessable per-user if uid known |

### 9.3 Capability assessment

| Requirement | Supported today? | Notes |
|---|---|---|
| Anonymous processing | **No** | All actions require `auth.getUser()`; storage paths use `user.id` |
| Temporary results | **No** | No expiry/lifecycle/cleanup job |
| Authenticated history | **Yes** | `restorations` + gallery |
| Save generated images | Yes, automatic | |
| Credit-based processing | Yes, but not atomic/not authoritative (Â§10) | |
| Job tracking/refund audit | **No** | No jobs or credit-ledger table. `transactions` only records purchases |
| Retention/cleanup | **No** | Privacy copy says users can delete from the dashboard (true for results) and FAQ says auto-delete (false) |
| Payment idempotency | **[U]** | Needs a unique constraint on `transactions.razorpay_payment_id` (column not even stored) |

### 9.4 Evaluation for new requirements **[R]**
- Add `restoration_jobs` (id, user_id/anon id, status, model_chain, replicate_ids, cost_estimate, created_at, finished_at, error, refunded boolean) and `credit_ledger` (append-only: user_id, delta, reason, job_id/payment_id, unique key). Derive `profiles.credits` from it or protect it via a SECURITY DEFINER function.
- Add `razorpay_payment_id` to `transactions` with a **unique** index.
- Add a lifecycle: delete originals after the pipeline finishes (or after N hours); delete guest results after N hours via scheduled job (Supabase `pg_cron` or a Vercel/Cloud cron) **[R]**.
- Indexes to confirm: `restorations(user_id, created_at desc)`, `transactions(user_id, created_at desc)` **[U]**.

---

## 10. Credit and Payment System Assessment

### 10.1 Implemented flow **[V]**

1. Sign-up: 3 credits presumably granted by DB default/trigger **[U]**.
2. `initializePipeline`: reads `profiles.credits`; if `<= 0` throws; **writes `credits - 1`** (read-modify-write, two statements, no transaction, **update result not checked**).
3. Pipeline runs; on browser-detected error `refundCredit()` is invoked (if the stale-state condition were true).
4. Purchase: `createRazorPayOrder` â†’ Razorpay order for `299` in `USD`, notes `{userId}`; browser opens checkout; `handler` merely alerts and reloads.
5. Razorpay posts webhook â†’ HMAC check â†’ on `payment.captured` **or** `order.paid`: read credits, write `credits + 15` and `plan_name: "pro"`; insert into `transactions`.

### 10.2 Vulnerability and defect register

| ID | Issue | Evidence | Impact | Severity |
|---|---|---|---|---|
| PAY-01 | **`refundCredit` is unconditional.** Any logged-in user can call it N times from the console and receive N credits. | `restoreAction.ts` `refundCredit` | Unlimited free service/cost | Critical |
| PAY-02 | **Credit gate not enforced where cost occurs.** `startAIPrediction` neither checks login nor credits; deduction lives in a separate call the client can skip. | `restoreAction.ts` | Free/unauthenticated AI use | Critical |
| PAY-03 | **Race condition / double spend.** Two concurrent `initializePipeline` calls both read the same balance and both write `credits-1`; the user pays for one run but gets two. | `initializePipeline` | Revenue leakage | High |
| PAY-04 | **Deduction result ignored.** If the `update` fails, the run proceeds anyway. | `initializePipeline` (no `error` check) | Free runs | Medium |
| PAY-05 | **Auto-refund effectively dead.** `loadingText` inside the `catch` is the value captured when `handleRestore` was created (`""`), so `includes("Phase")` is false. | `RestoreButton.tsx` ~L233 | Users lose credits on failure; conflicts with the Refund Policy that promises a refund on system errors | High |
| PAY-06 | **Failure before/after the AI stage not reconciled.** If upload succeeded and `initializePipeline` threw nothing, but the tab closes, credit is gone, no record. | whole client orchestration | Support burden | Medium |
| PAY-07 | **Webhook not idempotent.** No check on payment ID/order ID before crediting; `transactions` insert result is not checked; update error is thrown *after* the insert; errors return 400 â†’ Razorpay retries â†’ duplicates are possible. | `webhook/razorpay/route.ts` | Double credit grants | High |
| PAY-08 | **Two events, one payment.** Handler grants on both `payment.captured` and `order.paid`; if both events are enabled in the Razorpay dashboard **[U]** each payment yields 30 credits. | same | Over-crediting | High |
| PAY-09 | **Fixed 15 credits regardless of amount/order.** Any captured payment carrying `notes.userId` yields 15 credits. Only `razorpay_order_id` is stored; the paid amount is not compared with the expected price. | same | Wrong grants if other products/orders are added | Medium |
| PAY-10 | **Webhook read-modify-write** (`credits + 15`) can lose concurrent updates (e.g., a restore running while a payment lands). | same | Credit drift | Medium |
| PAY-11 | **`plan_name: "pro"` set permanently on first purchase.** `isPro` then removes watermarks for **all** later runs, including from remaining free-trial credits. Also "pro" is not a subscription state. | webhook + `initializePipeline` | Minor revenue/semantics | Low |
| PAY-12 | **Signature comparison is not constant-time and missing secret is not guarded.** `!==` on hex strings; if `RAZORPAY_WEBHOOK_SECRET` is unset, `createHmac(undefined)` throws â†’ 400. | same | Low (timing attack impractical) | Low |
| PAY-13 | **Credits never expire**; no expiry field is used. | â€” | Business choice | Info |
| PAY-14 | **Client success handler is cosmetic**: alert + page reload; if the webhook is slow the user sees old balance; no polling/confirmation. | `BuyCreditsButton.tsx` | UX | Low |
| PAY-15 | **Purchase options mismatch**: 50-credit pack advertised but no code path creates an order for it; order notes hold `userId` only (no `package`). | `Plans.tsx`, `razorpayCheckout.ts` | Lost sales/credibility | Medium |
| PAY-16 | **Currency USD on Razorpay** requires international payments to be enabled on the account **[U]**. | `razorpayCheckout.ts` | Checkout may fail for some merchants | Unknown |
| PAY-17 | **Client-generated invoice** (jsPDF) from transaction rows; not a tax invoice (no GST/VAT data) **[V]**. | `DownloadInvoiceBtn.tsx` | Compliance (jurisdiction **[U]**) | Low-Medium |
| PAY-18 | **Amount stored as `paymentData.amount / 100`** â€” correct for USD/INR minor units. | webhook | OK | Info |

### 10.3 Recommended design **[R]**
- A single SQL function `consume_credit(user_id, job_id)` doing `UPDATE profiles SET credits = credits - 1 WHERE id = $1 AND credits > 0 RETURNING credits` (atomic), writing a `credit_ledger` row, and called **server-side inside the same server action that starts the prediction** (merge `initializePipeline` + `startAIPrediction`).
- Refunds only server-side: when Replicate reports `failed`/`canceled`, or when a job times out, keyed by `job_id` with a unique constraint (one refund per job).
- Webhook: insert into `payments(razorpay_payment_id UNIQUE, â€¦)` first; on unique violation return 200 without crediting. Handle only one event type. Derive credits from the order's package. Return 200 for already-processed events.
- Replace "pro" flag with a derived "has paid â‰¥ 1 order" or per-image watermark decision made server-side from the ledger.

---

## 11. SEO and Discoverability Assessment

| Item | State | Evidence |
|---|---|---|
| Titles | Root template `"%s | Phixl AI"`; home title "Phixl AI | Bring Your Family History Back to Life" | `layout.tsx`, `page.tsx` |
| Meta descriptions | Present on home and each page | |
| Keywords meta | Present on home (ignored by Google; harmless) | `page.tsx` |
| Canonical | **Only on `/`** (`alternates.canonical: "/"`) resolved against `metadataBase` = `NEXT_PUBLIC_SITE_URL` or `https://www.phixl.online` | `page.tsx`, `layout.tsx` |
| Open Graph / Twitter | Present at layout level; `url` hard-coded `https://www.phixl.online`; image `/og-image.png` (â‰ˆ 0.95 MB, 1200Ã—630 declared) | `layout.tsx` |
| Sitemap | `app/sitemap.ts`: host **`phixl.online`** (no `www`); includes `/pricing` and `/refunds` (**404s**); omits `/login`,`/register` (fine) | |
| Robots | allow `/`, disallow `/dashboard/`, `/api/`; sitemap host `phixl.online` | `app/robots.ts` |
| Host consistency | Sitemap/robots use apex; metadata/OG use `www` â†’ canonical/sitemap mismatch | |
| Structured data | **None** (no JSON-LD: Organization, WebSite, FAQPage, Product/Offer, HowTo) | grep |
| Heading hierarchy | One `h1` (Banner); sections use `h2` via `SectionHeading` **[I]**; footer uses `h3` without a section `h2` | |
| Image alt | Hero slider alts descriptive; swiper slides all share one alt; logo alt "logo" on auth forms | |
| Indexability | `/login`, `/register` indexable; dashboard `noindex` set in metadata | |
| Internal links | Anchor links in nav; footer legal; no content pages | |
| Duplicate content | None found; legal text is unique | |
| Performance as SEO signal | Dynamic rendering for all pages, 2Ã—â‰ˆ0.5 MB hero JPGs | Â§12 |
| Content footprint | A single page. **No keyword landing pages, no blog, no examples gallery** | |

### Opportunity analysis (no ranking or traffic claims are made)
The target phrases ("restore old photos online", "colorize black and white photos", "repair damaged old photographs", "old family photo restoration", "restore faded photographs", "AI photo restoration") each represent a distinct search intent. Today one page tries to serve all of them. [R] Create separate indexable landing pages per intent (each with a working free tool/demo area, 4â€“6 real before/after examples, FAQ with `FAQPage` JSON-LD, internal links), plus a "how to scan old photos" guide (the FAQ already contains useful advice). Fix canonical/sitemap host and remove dead URLs first. Keyword competitiveness and traffic potential are **[U]**; validate with Search Console and a keyword tool before investing.

---

## 12. Performance and Security Assessment

### 12.1 Performance **[V unless marked]**

| Area | Observation |
|---|---|
| Rendering | `getUser()` in root layout and in middleware (two Auth round-trips per page view; plus again in each dashboard page). All routes dynamic. |
| Images | Hero uses two â‰ˆ 510 KB JPGs with `priority`; swiper has 4 more JPGs (`old-img*.jpg`, 36â€“215 KB). Next image optimisation is on and `formats: ["image/avif","image/webp"]` is configured, so served bytes are likely smaller **[I]**. `og-image.png` â‰ˆ 0.98 MB. |
| JS | 14 client components; `swiper` is lazy-loaded; `jspdf` only on profile; `gsap` listed but unused (not bundled if unused). Razorpay script loaded on click only (good). Bundle sizes were **not measured** (no build run; read-only audit). |
| Third parties | GA loads on every page without consent. |
| AI latency | 4 sequential models + 9 s idle + polling; likely minutes **[I]**; whole run bound to an open tab. |
| Fonts | `next/font` Geist, `display: swap` (good). |
| Mojibake | Several source comments/strings display with corrupted characters (e.g. in `RestoreButton.tsx` button label "Restore Premium â€¦", `Banner.tsx` icons) â€” suggests an encoding mismatch in those files **[I]**; verify in the browser. |

### 12.2 Security findings

| ID | Finding | Evidence | Severity |
|---|---|---|---|
| **SEC-01** | **Plaintext credentials and internal hostnames in a public static file** (`public/gautma.txt`; appears to be a pasted chat). Served at `/gautma.txt`, committed in `fb1b20c`. | `public/gautma.txt`, git history | **Critical** |
| **SEC-02** | `startAIPrediction` and `checkPredictionStatus` perform **no authentication**; model identifier and `input` come from the caller; token = owner's `REPLICATE_API_TOKEN`. Server actions are HTTP POST endpoints and their IDs ship in client JS. Whether they can be invoked from an unauthenticated session on non-dashboard paths depends on Next's action routing **[U â€“ needs a test]**; the code itself does not stop it. | `restoreAction.ts` | **Critical** |
| **SEC-03** | `refundCredit` unlimited credit minting (PAY-01). | | **Critical** |
| **SEC-04** | `finalizeRestoration(url, userId, isPro)`: no auth check; trusts client `userId`/`isPro`; server `fetch(url)` of arbitrary URL (**SSRF** to internal networks / metadata endpoints, limited by sharp parsing the result); no size cap on the downloaded body (memory/time DoS). Writes use the caller's own Supabase session, so RLS (if correct) may prevent cross-user writes **[U]**. | | **High** |
| **SEC-05** | **No rate limiting anywhere** (login, register, restore, contact, order creation). | grep: no limiter | High |
| **SEC-06** | Webhook idempotency/ordering (PAY-07/08). | | High |
| **SEC-07** | **Server-side upload validation absent.** Browser uploads directly to Supabase; MIME/size checks are only in the dropzone. Bucket restrictions **[U]**. Extension taken from user file name. | `RestoreButton.tsx`, `ImageUpload.tsx` | Medium-High |
| **SEC-08** | **False privacy statements** (auto-delete, "originals never stored", "100% Private") and a claim that deepfakes are "technically restricted" with no code to do so. Legal exposure under consumer-protection and privacy rules (jurisdiction **[U]**). | `Banner.tsx`, `FAQ.tsx`, `WhyChoose.tsx`, `utils/content.ts` | High |
| **SEC-09** | **Public buckets with long-lived URLs** for original and restored family photos; unauthenticated access to anyone holding a URL. Replicate fetching the original requires a public/signed URL; signed URLs with short expiry would reduce exposure. | `getPublicUrl` calls | Medium |
| **SEC-10** | **Open redirect in OAuth callback**: `NextResponse.redirect(\`${origin}${next}\`)` with attacker-controlled `next`; a value beginning with `@` (e.g. `@evil.example`) produces `https://www.phixl.online@evil.example` which browsers resolve to the attacker's host. Only reachable after a valid `code`, but still exploitable in phishing chains. | `app/api/auth/callback/route.ts` | Medium |
| **SEC-11** | **No security headers** configured (CSP, HSTS, X-Frame-Options/frame-ancestors, Referrer-Policy, Permissions-Policy) in `next.config.ts`; Vercel adds some defaults **[U]**. | `next.config.ts` | Medium |
| **SEC-12** | `service_role` client created at **module scope** in the webhook route. Acceptable for server-only code, but any future import of that module into client code would leak it; also `SUPABASE_SECRET_KEY` and `DB_PASSWORD` present in env with no use. | webhook route, `.env.local` names | Low |
| **SEC-13** | Verbose `console.log` in `registerAction`; raw error messages returned from login (`error.message` enables account-state enumeration depending on Supabase setting). | `registerAction.ts`, `loginAction.ts` | Low |
| **SEC-14** | **Analytics before consent**; "Do Not Sell" link exists but no consent management. | `layout.tsx`, `Footer.tsx` | Low-Medium (jurisdiction **[U]**) |
| **SEC-15** | **Unused/stray files in `public/`**: `blobalcss.txt` (copy of CSS) and `gautma.txt`. `.txt` files are served. | `public/` | See SEC-01 |
| **SEC-16** | `deleteImageAction` accepts `imagePath` from the client independent of the row it deleted; with RLS correct it can at most remove files the user may delete anyway **[U]**; if storage policies are permissive, a user could delete another user's file path. Also leaves the original in `restoration_images`. | `deleteImageAction.ts` | Medium |
| **SEC-17** | **No moderation/CSAM/abuse controls** on uploaded content; public buckets increase the platform's exposure. | â€” | Medium (policy) |

### 12.3 Anonymous uploads and public processing endpoints
There are **no anonymous endpoints designed for upload today**. The risk is the opposite: three server actions that accept unauthenticated or unverified calls (SEC-02/04) act as de-facto public processing endpoints. Any guest feature must be built on a different, deliberately designed path (Â§13/Â§14), after SEC-02/03/04 are closed.

---

## 13. Free Guest Experience Feasibility

Principle: **conventional image processing must be labelled "Enhance" / "Adjust", never "AI restoration".** Anything that runs in the visitor's browser has zero server cost and no upload, which also supports the privacy message honestly ("this tool never uploads your photo").

### 13.1 Feature assessment

| # | Feature | Browser-side? | Suitable libraries / approach | AI? | Processing cost | Server needed? | Abuse risk | Output quality | Complexity |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Brightness / contrast (+ levels, auto-levels, gamma) | **Yes** | Canvas 2D `filter`/`ImageData`; or WebGL shader; auto-levels from histogram | No | None | No | None | Good for faded scans | **Low** |
| 2 | Sharpening | **Yes** | Unsharp-mask convolution on `ImageData`, WebGL; or WASM (e.g. Photon, OpenCV.js) | No | None | No | None | Modest; amplifies noise and scratches; cannot invent detail | **Lowâ€“Medium** |
| 3 | Resize | **Yes** | `canvas.drawImage` with `imageSmoothingQuality:"high"`; Pica (Lanczos) for better down-scaling | No | None | No | None | Downscale excellent; **upscale is only interpolation** â€” must not be sold as "HD upscaling" | **Low** |
| 4 | Basic enhancement (auto contrast, white balance, dust/noise reduction, B&W tone) | **Yes** | Canvas/WebGL pipelines; OpenCV.js for denoise/inpaint of marked spots | No | None | No | None | Visible improvement on faded photos; will not repair tears/scratches | **Medium** |
| 5 | Before/after comparison | **Yes** | Already in repo: `react-compare-slider` (`ImageUpload.tsx`) | No | None | No | None | n/a | **Low (reuse)** |
| 6 | Colourisation | **Partially** | See 13.2 | Real colourisation needs a neural model | If in-browser model: none to you, but heavy for the user | No | Low | Tone/tint fine; realistic colour poor without AI | **High** |
| 7 | Preview and download | **Yes** | `canvas.toBlob` + `<a download>`; show a preview via object URL | No | None | No | None | Output JPEG/PNG; EXIF stripping consideration | **Low** |

### 13.2 Colourisation without paid AI â€” honest assessment
- **Conventional (non-AI) colourisation does not produce realistic colour.** A grayscale image contains no hue information; choosing skin, sky, clothing or foliage colours requires semantic understanding of what is in the picture. Pure image-processing can only do **toning**: sepia, cyanotype, a user-chosen colour tint or a simple duotone/split-tone gradient map. This can be offered as **"Tone / Tint"** and must not be marketed as colourisation.
- **Manual "paint-brush" colourisation** (user scribbles colours; Levin-style optimisation) is non-AI and feasible in the browser but is slow for users and rarely gives good faces **[A]**.
- **Open-source colourisation neural networks can run in the browser** (via ONNX Runtime Web / WebGPU / WASM) with model files of tens to hundreds of MB. This removes your API cost but adds large downloads, device-dependent speed, model-licence checks and quality that is typically below the server pipeline you already use (DDColor). Whether a specific model is suitable is **[U]** â€” requires a prototype and licence review. Do not commit to this without testing on real old family photos.
- **Recommended alternative**: show a **free tone preview** in the browser (sepia/cool/warm), and sell realistic colourisation as the paid AI step, using a small, cropped, low-resolution server preview to show the difference **[R]**.

### 13.3 Verdict
Features 1â€“5 and 7 are feasible entirely in the browser at no server cost, using the Canvas API (and optionally Pica / a WASM library). They need **no backend, no storage and no login**, and they carry no abuse risk. Feature 6 should be offered only as "toning" in the free tier. Library versions and bundle sizes were not evaluated **[U]** (no installs were allowed).

---

## 14. Premium Feature Opportunities

### 14.1 Proposed guest journey assessment

| Step | Feasible? | Notes |
|---|---|---|
| 1. Visitor opens homepage | Yes | |
| 2. Uploads a photograph | Yes, **in-browser only** | Hold the `File` in memory/Object URL; no upload |
| 3. Chooses a free basic tool | Yes | Â§13 |
| 4. Processing without registration | Yes for client tools | Zero server cost |
| 5. Preview | Yes | Reuse `ReactCompareSlider` |
| 6. Download | Yes | Free; consider small corner mark only if you want attribution |
| 7. Optional registration CTA | Yes | Show *after* the output, with a concrete benefit ("Restore damage and add colour with AI â€“ 3 free credits") |
| 8. Registered users save to dashboard | Yes | Upload the already-processed blob after sign-in via the same flow (new action, not the current one). Keep the file in `IndexedDB`/memory across the OAuth redirect so the user does not lose it |

**Secure temporary storage:** not needed for client-only tools. If a guest ever needs server-side processing (AI), use (a) Supabase **anonymous sign-ins** or a signed guest token with Turnstile, (b) a private bucket, (c) a short-lived signed URL for Replicate, (d) a scheduled cleanup (24 h) **[R]**; confirm anonymous sign-in availability and policies in current Supabase docs **[U]**. Do **not** reuse today's `restoreAction.ts`.

### 14.2 Recommended tiering

| Tier | Features | Server cost | Gate |
|---|---|---|---|
| **A. Free guest** (no login) | Resize, brightness/contrast/levels, light sharpen, B&W/sepia/tone, before/after, download | None | None; size limit client-side |
| **B. Registered free** (login, email-verified) | Everything in A + save to dashboard history; **1â€“3 AI trials** (watermarked, standard 2Ã— output, face restoration *or* damage repair, not the full chain); email receipt | Bounded: â‰¤ 3 Ã— cheaper-chain cost, with CAPTCHA + per-IP limit | Verified email |
| **C. Paid** | Full pipeline (damage + faces + colourisation + upscale), high-res output, no watermark, per-job options, history retention, batch queue, re-run with different settings | Per credit | Credits |

### 14.3 Premium feature notes

| Feature | Present today | Value to user | Cost to Phixl | Notes |
|---|---|---|---|---|
| Advanced AI restoration | Yes (always-on chain) | High | High | Make it selectable (damage / faces / colour / upscale) to protect margins |
| High-resolution restoration | Yes (~8Ã— scale **[I]**) | Medium (print) | High (GPU + PNG storage) | Offer 2Ã—/4Ã— choice; huge outputs are rarely needed |
| Scratch and damage removal | Yes (Replicate model) | High | Medium | Consider mask-based approach for the paid tier |
| Face restoration | Yes (CodeFormer) | High | Medium | Add fidelity slider (identity vs. sharpness) â€” likeness matters for family photos |
| Professional-quality output | Partly | Medium | | Offer TIFF/JPEG quality options; stop forcing PNG |
| Batch / multiple images | No | High for archivists | Linear | Needs a job queue first |
| Saved history | Yes | Medium | Storage | Add retention window (e.g., 90 days) |
| "Photo pack" bundles | No | High | | Matches infrequent-use pattern better than small credit packs |

---

## 15. First-Time Visitor Conversion Strategy

The product is bought rarely: a user may restore a handful of photos once, then not return for months. [R] Optimise the **first session** rather than relying on retention.

### 15.1 Funnel today vs. proposed

| Stage | Today | Proposed |
|---|---|---|
| Land | Static pitch, one slider | Pitch + **drop zone in the hero** |
| First value | After sign-up + minutes of processing | In seconds, in-browser (free tools) |
| Proof | One before/after | Free tool result on *their own* photo + AI example gallery |
| Registration | Required first | Offered after the free output, tied to "save + AI restoration" |
| Pay | Dashboard only | After they see AI preview of *their* photo (watermarked, cheap chain) |

### 15.2 Tactics, with caveats
1. **Immediate demonstration** â€” hero drop zone running tier-A tools.
2. **Free limited processing** â€” 1â€“3 AI trials, watermarked, behind sign-in; cap by device + IP + verified email.
3. **Downloadable result** â€” free tool outputs download without registration.
4. **Register after output** â€” the CTA appears next to the Download button.
5. **Save to account** â€” "Create a free account to keep this and all future restorations."
6. **Premium upgrade CTA** â€” shown on the AI-trial result (with watermark visible) and on zero-credit state.
7. **Pack design** â€” sells better as outcomes than counts: "1 photo $X", "Family pack â€“ 15 photos". Today's 15-credit/$2.99 and unreachable 50-credit/$7.99 are already low-priced; pricing experiments are **[R]**, results unknown.
8. **Email capture** â€” optional checkbox at sign-up and on download: "Send me tips and offers" (unchecked by default).
9. **Referral** â€” "Give a friend 1 free restoration, get 1": requires the ledger (Â§9) and fraud checks; only after Phase 3.

### 15.3 Email: transactional vs. marketing

| | Transactional | Marketing |
|---|---|---|
| Examples | Sign-up confirmation, password reset, payment receipt, "your restoration is ready", failed-job notice | Tips, new feature news, promotions, abandoned-trial reminders, anniversary/"Mother's Day" campaigns |
| Needs consent? | No (service messages tied to an action) | **Yes** â€” explicit, recorded opt-in, easy unsubscribe in every message, honouring GDPR / ePrivacy / CAN-SPAM / CASL as applicable **[A: jurisdictions unknown â€” obtain legal review]** |
| Today in code | Supabase Auth emails only (default sender **[U]**); no receipt emails; no job-ready emails | Nothing: no list, no consent field, no unsubscribe, no ESP |
| Storage needed | â€” | `marketing_consent boolean`, `consent_at`, `consent_source`, `unsubscribed_at` on `profiles` or a separate table |

Suggested follow-ups (permission-based): receipt immediately; "your photo is ready" if the job is moved server-side; **one** reminder if a user signed up and never restored; a seasonal reminder only to opted-in users. Do not email guests who only used a browser-only tool unless they typed in an address and opted in.

### 15.4 Measurement (missing)
GA is installed but no custom events are visible in code **[V]**. Track: hero upload started, tool used, download clicked, sign-up shown/completed, first AI run, paywall viewed, checkout opened, payment succeeded. Without these there is no baseline for any conversion claim.

---

## 16. Product Positioning Assessment

| Question | Answer from the site | Verdict |
|---|---|---|
| What does it do? | Repairs tears/scratches, colourises faded photos | **Clear** |
| Who is it for? | Families/genealogy ("Your Family Archives", "ancestors") | Clear, but no genealogists/archivist-specific content |
| What makes it different? | "Artifact-free", "respects facial structure", "historically accurate colour" | Stated as claims, **no evidence**; "artifact-free" is not a verifiable property and the pipeline applies aggressive face reconstruction (fidelity 0.3) which can change likenesses |
| Why trust it? | Privacy claims, legal pages | Claims contradict the code (SEC-08); no named team, no reviews, no case studies, no contact address beyond a form/email |
| Why pay? | Watermark-free, "artifact-free quality" | Misleading: free runs use the same pipeline and quality (`Plans.tsx` suggests otherwise) |
| What can I do free? | "3 Free Generations" with watermark | Visible only in pricing and register-page metadata; the hero says "Restore Your First Photo Free" but requires sign-up |

### Gaps preventing a polished commercial feel
No live demo; no social proof; one-page site; pricing mismatch; inconsistent claims; no custom 404/500; no password reset; no consent banner; documentation (`README`) out of date; `DESIGN.md` describes a different brand; no status/support SLA; no refund automation; no feature comparison; no sample galleries per use case. Competitor capabilities and pricing were **not researched** and none are asserted here.

---

## 17. Technical Debt and Risks

| ID | Item | Risk | Evidence |
|---|---|---|---|
| TD-01 | Credit logic split across client and server | Cost/revenue integrity | `RestoreButton.tsx` â†” `restoreAction.ts` |
| TD-02 | Whole pipeline orchestrated from the browser, no jobs table | Lost credits, lost spend, can't resume | |
| TD-03 | No SQL/migrations/RLS in repo | Schema is undocumented, unreproducible | no `supabase/` |
| TD-04 | No tests/CI | Regressions go unnoticed | none present |
| TD-05 | `any` used widely (`inputData: any`, `catch (error: any)`, `user: any`) | Type safety | multiple |
| TD-06 | Next 16 deprecates `middleware.ts` â†’ `proxy` | Future upgrade | dev server warning |
| TD-07 | Root layout calls Supabase on every request | Latency, no static pages/CDN | `layout.tsx` |
| TD-08 | Unused dependencies/vars (`gsap`, `SUPABASE_SECRET_KEY`, `DB_PASSWORD`, unused `options` in middleware cookie loop, commented-out blocks in `contact/page.tsx`, `Link` import in dashboard page) | Noise | |
| TD-09 | Documentation drift (`README`, `DESIGN.md`, `AGENTS.md` boilerplate) | Onboarding confusion | |
| TD-10 | Mixed colour tokens (legacy `red-brand` and new `brand-pink/rose`) and mixed layout systems (new `ui/*` primitives on landing, older ad-hoc classes in dashboard/nav) | Design inconsistency | `globals.css` comment "kept for backwards-compat" |
| TD-11 | Hard-coded values: GA ID, price (299), credits (15), model IDs in a client file | Change risk | |
| TD-12 | Unpinned `nightmareai/real-esrgan` and pinned others | Output drift when model updates | `RestoreButton.tsx` |
| TD-13 | Hard-coded 3 s sleeps and polling loops | Slow, wasteful | |
| TD-14 | Output format forced to large PNG | Storage/egress cost | `finalizeRestoration` |
| TD-15 | Typos in UI ("How it workes", "succesfully", "occured") | Polish | |
| TD-16 | Sitemap/robots/OG hosts inconsistent | SEO | |
| TD-17 | No HEIC / EXIF-orientation handling | Mobile users (iPhone) fail | `ImageUpload.tsx` accepts JPG/PNG/WebP only |
| TD-18 | Third-party dependency on Replicate availability/pricing; models pinned to specific community versions | Vendor/maintenance risk | |
| TD-19 | Licence/compliance review of model licences for commercial use not evidenced | Legal | **[U]** |

---

## 18. Prioritized Improvement Roadmap

Effort estimates assume one developer familiar with the codebase; they are rough **[A]**.

### Phase 1 â€” Immediate improvements (high impact, low complexity, low operational cost)

| # | Recommendation | Business impact | Complexity | Effort | Cost implications | Dependencies | Priority |
|---|---|---|---|---|---|---|---|
| 1.1 | Remove `public/gautma.txt` (and `blobalcss.txt`); **rotate every credential it mentions**; purge from git history; check whether the repo is public | Removes a live credential leak | Low | 1â€“2 h (+ rotation by owner) | None | Repo owner access | **P0** |
| 1.2 | Make `startAIPrediction`/`checkPredictionStatus` require an authenticated user, **verify and deduct the credit inside the same call**, and allow-list the 4 model IDs | Stops unbounded spend | Lowâ€“Med | 0.5â€“1 day | Saves money | none | **P0** |
| 1.3 | Remove or replace `refundCredit` with a server-side refund tied to a job ID that only fires on a Replicate `failed` status; fix the stale-closure bug | Stops infinite credits; honours Refund Policy | Med | 0.5â€“1 day | None | 1.2, ideally job table (3.1) | **P0** |
| 1.4 | `finalizeRestoration`: derive `userId` from the session, derive `isPro` server-side, accept only Replicate-hosted URLs (host allow-list) and cap download size | Closes watermark bypass and SSRF | Low | 0.5 day | None | 1.2 | **P0** |
| 1.5 | Make the credit decrement atomic (SQL function/RPC) | Prevents double-spend | Med | 0.5 day | None | DB access | P0 |
| 1.6 | Webhook: store `razorpay_payment_id` with a unique index; handle one event; return 200 on duplicates; check insert/update results | Prevents double grants | Med | 0.5â€“1 day | None | DB migration | **P0** |
| 1.7 | Correct the homepage/FAQ/privacy claims **or** implement the claims (delete originals after processing; add retention) | Legal/trust | Low (copy) / Med (code) | 1 h / 1â€“2 days | Storage savings if implemented | decision | P1 |
| 1.8 | Fix `app/sitemap.ts` (remove `/pricing`, `/refunds`, use `www`), align `robots.ts`, add `noindex` to `/login`,`/register` or keep indexable deliberately | SEO hygiene | Low | 1â€“2 h | None | pick canonical host | P1 |
| 1.9 | Validate the OAuth `next` parameter (must start with a single `/`, not `//` or `@`) | Closes open redirect | Low | 1 h | None | | P1 |
| 1.10 | Replicate account **spend cap/alert**; Supabase usage alerts | Cost safety net | Low | 1 h | None | dashboard access | P1 |
| 1.11 | Add `forgot-password`/`reset-password` pages | Support load, retention | Lowâ€“Med | 0.5 day | None | | P1 |
| 1.12 | Custom `not-found.tsx` / `error.tsx`; fix typos ("How it workes") | Polish | Low | 2 h | None | | P2 |
| 1.13 | Add basic security headers in `next.config.ts` | Hardening | Low | 2â€“3 h | None | CSP testing vs GA/Razorpay/hCaptcha | P2 |

### Phase 2 â€” Product experience (guest tools, homepage, journey, registration)

| # | Recommendation | Impact | Complexity | Effort | Cost | Dependencies | Priority |
|---|---|---|---|---|---|---|---|
| 2.1 | **Hero drop zone** with browser-only tools: resize, brightness/contrast/levels, sharpen, tone, compare, download (Â§13) | Highest conversion upside; time-to-value â†’ seconds | Medium | 1â€“2 weeks | **$0 per use** | none | **P0/P1** |
| 2.2 | Post-result CTA to sign up and "save" (carry the processed file across OAuth via IndexedDB) | Converts guests | Medium | 3â€“5 days | None | 2.1 | P1 |
| 2.3 | CTA routing: "Restore" â†’ `/register` (not `/login`), keep a "Log in" secondary | Fewer drop-offs | Low | 1 h | None | | P1 |
| 2.4 | Examples gallery (6â€“10 before/afters by damage type) and real testimonials with consent | Trust | Lowâ€“Med | 2â€“4 days + content | None | content | P1 |
| 2.5 | Email verification enforced + CAPTCHA (Turnstile/hCaptcha) on sign-up | Anti-farming | Lowâ€“Med | 1 day | Free tiers **[U]** | | P1 |
| 2.6 | Pre-upload client-side resize/compress + EXIF orient + HEIC conversion | Fewer failures, lower storage/GPU cost | Medium | 3â€“5 days | Reduces cost | | P1 |
| 2.7 | Server-side job model (`restoration_jobs`) with Replicate webhooks, so users can leave the tab; "your photo is ready" email | Reliability; removes polling | High | 1â€“2 weeks | Slightly more DB; fewer function seconds | 1.2, 1.3 | P2 |
| 2.8 | Consent banner before GA; privacy policy update | Compliance | Lowâ€“Med | 1â€“2 days | None / CMP fee **[U]** | | P2 |
| 2.9 | Homepage visual upgrade towards "premium": motion on hero, product mockups, scroll narrative, consistent design tokens | Perceived quality | Medâ€“High | 1â€“3 weeks | None | brand decisions | P2 |

### Phase 3 â€” Monetisation

| # | Recommendation | Impact | Complexity | Effort | Cost | Dependencies | Priority |
|---|---|---|---|---|---|---|---|
| 3.1 | `credit_ledger`, `payments`, `restoration_jobs` tables; derived balance | Auditable money flow | Medâ€“High | 1 week | None | 1.5/1.6 | P1 |
| 3.2 | Make advertised packs real (e.g., 15 and 50 credits) via `package` in order notes; webhook derives credits from the order | Fixes pricing mismatch; lifts AOV | Medium | 2â€“3 days | Fees | 3.1 | P1 |
| 3.3 | Correct plan copy: free vs paid differences = watermark, resolution, options (not "quality") | Credibility | Low | 1 h | None | | P1 |
| 3.4 | Selectable AI options (damage / faces / colour / upscale 2Ã—â€“4Ã—), priced by cost to serve | Margin protection, user control | Medium | 1 week | Lower average C | 3.1 | P1 |
| 3.5 | Watermarked **AI preview** at low resolution on the guest-to-registered path; pay to unlock full | Strong conversion lever | Medium | 1 week | Bounded GPU per signup | Phase 1 fixes | P2 |
| 3.6 | Family/â€œarchiveâ€ pack, optional batch queue | Revenue per customer | High | 2â€“3 weeks | Linear GPU | 2.7 | P3 |
| 3.7 | Referral program | Growth | Med | 1 week | Bonus credit cost | 3.1 | P3 |
| 3.8 | Tax-compliant invoices (server-generated) and receipt email | Compliance | Med | 3â€“5 days | None | jurisdiction | P2 |
| 3.9 | Marketing email list with consent + unsubscribe (ESP) | Re-engagement | Med | 3â€“5 days | ESP fee | consent schema | P3 |

### Phase 4 â€” Growth (SEO, landing pages, analytics, performance, scalability)

| # | Recommendation | Impact | Complexity | Effort | Cost | Dependencies | Priority |
|---|---|---|---|---|---|---|---|
| 4.1 | Keyword landing pages (colourise, repair damaged, restore faded, family photo restoration) each embedding the free tool | Organic traffic **[U: unquantified]** | Med | 1â€“2 weeks + content | None | 2.1 | P2 |
| 4.2 | JSON-LD: `Organization`, `WebSite`, `FAQPage`, `Product/Offer`, `HowTo` | Rich results eligibility | Low | 1 day | None | | P2 |
| 4.3 | Event analytics funnel + Search Console + Core Web Vitals monitoring | Evidence for decisions | Low | 1â€“2 days | Free | | P1 |
| 4.4 | Remove per-request `getUser()` from the root layout for public pages (read session from cookie only for nav state, or load user client-side) so marketing pages can be cached | Speed, lower Supabase load | Medium | 2â€“3 days | Lower | | P2 |
| 4.5 | Optimise hero images (smaller sources, responsive sizes), shrink `og-image.png` | LCP | Low | 0.5 day | None | | P2 |
| 4.6 | Rate limiting (Upstash/Redis or Vercel/WAF) on sign-up, restore, contact, checkout | Abuse control | Med | 1â€“2 days | Small | | P1 |
| 4.7 | Tests (unit for credit functions, e2e smoke), CI, error monitoring (Sentry or similar) | Stability | Med | 1 week | Tooling fee | | P2 |
| 4.8 | Storage lifecycle and retention policy; cheaper output formats | Cost | Med | 2â€“3 days | Savings | | P2 |
| 4.9 | Migrate `middleware.ts` â†’ `proxy` per Next 16 | Upgrade readiness | Low | 1â€“2 h | None | | P3 |

---

## 19. Missing Information and Further Investigation

| # | Question / gap | Why it matters | How to resolve |
|---|---|---|---|
| 1 | Supabase schema: exact columns, defaults, **triggers** (who grants the 3 credits?), indexes, FKs | Cannot confirm credit grant or integrity | Export schema (`pg_dump --schema-only` or dashboard SQL) |
| 2 | **RLS policies** on `profiles`, `restorations`, `transactions` | If users can `UPDATE profiles` directly via the public key, credits can be set to any value from the browser â€” the highest-risk unknown | Review policies; test with an ordinary user token |
| 3 | **Storage bucket policies** (public/private, size/MIME limits, who can insert/delete) | Ownership, SEC-07/09/16 | Dashboard â†’ Storage |
| 4 | Is "Confirm email" enabled? Custom SMTP? | Sign-up abuse, deliverability | Supabase Auth settings |
| 5 | Can unauthenticated clients invoke `startAIPrediction` (Next server-action routing)? | Confirms SEC-02 severity | Controlled test against a staging copy |
| 6 | Replicate: actual cost per run **C**, plan, spend cap, past 30-day spend, failure rate | Unit economics | Replicate dashboard |
| 7 | Razorpay: which webhook events are enabled; is international/USD enabled; fees | PAY-08, PAY-16 | Razorpay dashboard |
| 8 | Hosting: Vercel or self-hosted? Region, function timeout/memory, env config, domain redirects (apex â†” www) | `finalizeRestoration` limits; SEO host | Deployment console |
| 9 | Is the GitHub repo public? Has `gautma.txt` been exposed? Whose credentials are they? | Incident response | Repo settings; owner |
| 10 | Real traffic, conversion, bounce, device split, revenue, churn | No baseline for roadmap sizing | GA, Search Console, Razorpay |
| 11 | GA setup (there was a "GTM" commit message but only `GoogleAnalytics` is in code) | Tag duplication | Check GTM container |
| 12 | Jurisdictions of operator and customers; privacy/consumer-law obligations (GDPR/CCPA/India DPDP etc.) | Consent, retention, invoice rules | Legal advice |
| 13 | Licences of the four Replicate models for commercial use | Legal | Read each model card |
| 14 | Photo moderation/abuse process (CSAM, deepfake claim) | Platform liability | Policy + tooling |
| 15 | Mobile rendering, Lighthouse/CWV values, bundle size | Not measured (read-only, no build) | Run Lighthouse on production |
| 16 | Output quality on real customer photos (identity drift with fidelity 0.3, over-colourisation of colour photos) | Core product promise | Sample review; user feedback |
| 17 | Account-deletion/data-export handling | Privacy rights | Policy + feature |
| 18 | Browser-side colourisation model candidates, sizes, licences | Â§13.2 feasibility | Prototype |
| 19 | Support channel/volume and refund requests received | Validate PAY-05 impact | Support inbox |
| 20 | `.next`/build state at deploy (the earlier session deleted the local `.next` cache and replaced `logo.avif` with `logo.webp` to fix a dev crash; these local changes may be uncommitted) | Reproducibility | `git status` |

### Audit areas that could not be verified
Production behaviour (no network access to the live site), database contents, RLS/storage policies, Supabase Auth settings, Razorpay and Replicate dashboards, hosting configuration, Lighthouse/Core Web Vitals, bundle sizes, cost per run, mobile rendering on devices, and whether email confirmation is enabled.

---

## 20. Final Recommendations

1. **Treat Phase 1 as a blocker for any growth work.** Today a user can obtain credits for free (`refundCredit`), skip payment (`startAIPrediction` has no gate), and bypass the watermark (`finalizeRestoration`). Closing these takes days, not weeks.
2. **Handle the credentials file immediately** (SEC-01): delete, rotate, purge history, confirm whether the repository is public.
3. **Verify RLS on `profiles`** (unknown #2). If the table is client-updatable, all server-side fixes are moot until policy is corrected.
4. **Move credit and job control to the server**: one atomic "start job" action, a jobs table, Replicate webhooks, a ledger. This also enables "leave the tab", emails and refunds.
5. **Fix the story before scaling traffic**: align privacy claims with reality (or implement deletion), make pricing match checkout, and stop implying free output is lower quality.
6. **Build the browser-only guest tools** (resize, levels, sharpen, tone, compare, download). They cost nothing per visit, require no upload and give first-time visitors immediate value. Label them as "Enhance/Adjust", not AI; offer **toning**, not colourisation, in the free tier.
7. **Keep paid AI behind credits** and expose its options (damage, faces, colour, upscale) so cost follows what the photo needs. Measure real cost per run first.
8. **Then invest in growth**: keyword landing pages each embedding the free tool, JSON-LD, examples and testimonials, consent-aware analytics with a funnel, and permission-based email.
9. Update `README`, remove unused dependencies/files, add basic tests and monitoring.

---

## Appendix A â€” Evidence index

| Topic | File(s) / function(s) |
|---|---|
| Pipeline, credit deduction, refund, watermark | `actions/restoreAction.ts`: `initializePipeline`, `startAIPrediction`, `checkPredictionStatus`, `finalizeRestoration`, `refundCredit` |
| Browser orchestration, model IDs, retry, stale refund bug | `components/RestoreButton.tsx`: `handleRestore`, `executeWithRetry`, `waitForCompletion`, constants `SCRATCH_MODEL`, `FACE_MODEL`, `COLOR_MODEL`, `UPSCALE_MODEL` |
| Upload UI and validation | `components/ImageUpload.tsx`: `useDropzone` (`maxSize 5 MB`, JPG/PNG/WebP) |
| Orders and checkout | `actions/razorpayCheckout.ts`: `createRazorPayOrder`; `components/BuyCreditsButton.tsx` |
| Webhook | `app/api/webhook/razorpay/route.ts`: `POST` |
| Auth | `actions/loginAction.ts`, `registerAction.ts`, `logoutAction.ts`, `app/api/auth/callback/route.ts`, `components/LoginForm.tsx`, `SignupForm.tsx`, `utils/supabase/{server,client}.ts` |
| Route protection | `middleware.ts` (`config.matcher`), per-page `redirect("/login")` in `app/dashboard/**` |
| Gallery/delete | `app/dashboard/gallery/page.tsx`, `components/GalleryCard.tsx`, `actions/deleteImageAction.ts` |
| Profile/invoices | `app/dashboard/profile/page.tsx`, `components/DownloadInvoiceBtn.tsx` |
| Landing page | `app/page.tsx`, `components/Banner.tsx`, `HowItWorks.tsx`, `ImageSwiper.tsx`, `ImageReveal.tsx`, `WhyChoose.tsx`, `Plans.tsx`, `FAQ.tsx`, `Footer.tsx`, `Navbar.tsx` |
| SEO | `app/layout.tsx` (metadata), `app/sitemap.ts`, `app/robots.ts`, `app/manifest.ts` |
| Legal | `app/terms/page.tsx`, `app/privacy/page.tsx`, `app/refund-policy/page.tsx`, `utils/content.ts` |
| Config | `package.json`, `next.config.ts`, `tsconfig.json`, `postcss.config.mjs`, `.gitignore` |
| Stray files | `public/gautma.txt` (credential-bearing; not quoted), `public/blobalcss.txt` |

### Report section map (for verification)
Sections 1â€“20 are present as required by the specification (see Table of Contents). Appendix A is additional.
