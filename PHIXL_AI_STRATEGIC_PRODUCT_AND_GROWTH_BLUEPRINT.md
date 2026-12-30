# Phixl AI — Strategic Product & Growth Blueprint

| | |
|---|---|
| **Document** | `PHIXL_AI_STRATEGIC_PRODUCT_AND_GROWTH_BLUEPRINT.md` |
| **Date prepared** | 24 November 2026 |
| **Product** | Phixl AI — https://www.phixl.online |
| **Primary internal source** | `PHIXL_AI_COMPREHENSIVE_AUDIT.md` (Kiro CLI, static review of the Git working tree) |
| **Scope rule followed** | Research and architecture only. No application code, config, database or deployment was changed. The only file written is this report. No migrations or implementation code are included. |

> **Evidence labels used in this document**
> - **[V]** Verified by me in the repository during this exercise (I re-read the code, not only the audit).
> - **[S]** Sourced from an external page. The URL is in §24 with the publication date as indexed.
> - **[E]** Estimate or illustrative scenario computed from labelled inputs. Never a forecast.
> - **[A]** Assumption that needs validation.
> - **[R]** Recommendation.
> - **[U]** Unknown. I could not obtain the data. §22 and §12.7 say how to get it.
>
> **Limits of this research.** I could not access Google Keyword Planner, Google Trends, Search Console, Replicate/Razorpay/Supabase dashboards, or the live site. Where the brief asked for search volumes, RPMs or conversion rates, I do not invent them. I give formulas, labelled hypotheticals and the exact data to pull. Competitor facts come from vendor pages and third-party reviews of varying quality; I flag the weaker ones. Nothing here is legal or tax advice.

---

## Table of Contents

1. Executive Summary
2. Existing Product Assessment
3. International Market Opportunity
4. Competitor Research
5. User Psychology and Conversion Strategy
6. Free Photo Lab Feature Strategy
7. Guest User Journey
8. Registration and Dashboard Strategy
9. Premium AI Restoration Strategy
10. Credit and Pricing Architecture
11. Advertising and AdSense Monetization
12. SEO and Organic Acquisition
13. Privacy and International Compliance
14. Future Product Architecture
15. Database and API Architecture
16. Performance and Cost Optimization
17. Analytics and KPI Framework
18. Homepage and UX Strategy
19. AI-Assisted Implementation Strategy
20. Complete Business Model
21. Prioritized Implementation Roadmap
22. Technical Risks and Open Questions
23. Final Strategic Recommendations
24. Sources and Research References

---

## 1. Executive Summary

### 1.1 The answers to the questions that matter

| Question | Answer |
|---|---|
| What should visitors experience before login? | A browser-only **Photo Lab** that works on their own photo within seconds: auto-fix for faded scans, brightness/contrast/levels, tone (B&W, sepia, warm/cool), crop/rotate, resize, compress, format convert, before/after, free download. Nothing is uploaded. No account. No paid AI call. |
| What should registered users receive? | Saved history, and **two intro "AI previews"** (full pipeline, watermarked, reduced-size preview). The result is processed once and **unlocked** later with a credit. No second GPU run. |
| What stays exclusively premium? | Server AI: scratch/tear repair, face reconstruction, realistic colourisation, upscaling, clean full-resolution output, batch, long retention. |
| Which free tools cost no AI money? | Everything in the Lab shortlist (§6). All run on Canvas/WebGL/WASM in a Web Worker. Hosting cost is only the page and JS bytes. |
| How do we protect the AI budget? | Server-owned job state machine; credit debit and job creation in one atomic database function; model allow-list; Turnstile + email verification before intro credits; per-user and global daily caps; Replicate account spend limit; Replicate webhooks instead of browser orchestration. |
| How do we convert one-time visitors? | Show their own photo improved for free, then show their own photo **AI-restored behind a watermark**, then sell the unlock on the same screen. Sell outcomes ("this photo, print-ready"), not credit counts. |
| How is organic US/UK/EU traffic monetised? | Mainly through direct paid restoration. Advertising is a secondary experiment on text-rich guide pages only, after traffic exists. |
| Is AdSense worth it? | **Not now.** At illustrative RPMs, ads earn roughly $2–$9 per 1,000 sessions. A paid conversion of 0.1% at ~$6 net order value earns $6 per 1,000 sessions. Ads are only competitive with the weakest conversion case, and they add consent, approval and trust costs (§11). |
| How should the app be architected? | A modular monolith (Next.js 16 + Supabase + Replicate + one payment provider) in eight layers. Public pages become static/cacheable. No microservices. |
| What do we build first? | Risk containment (Phase 0), then data/credit/job foundations, then the Photo Lab. Not the homepage redesign (§21). |
| How do Opus and Sonnet split the work? | The split is reasonable but the model is not the control. Specs, adversarial tests, single-writer ownership and independent review are the controls (§19). |

### 1.2 Five findings that change the plan

1. **A licence problem the audit left open is a blocker.** CodeFormer, the face-restoration model in the paid pipeline, is published under the S-Lab License 1.0, which permits redistribution and use for **non-commercial** purposes [S]. The audit listed model licences as unknown (TD-19). Running it through a hosted API does not obviously cure that. Treat it as a Phase 0 legal item: contact the licensor, or replace the model. DDColor is reported as Apache-2.0 and Real-ESRGAN as BSD-3 [S, secondary source, verify]. I did not verify the licence of `microsoft/bringing-old-photos-back-to-life`.
2. **AI cost per job is small. Abuse and payment fees are the real economics.** Replicate's published per-run estimates for the four pinned models sum to roughly **$0.02** at default inputs [S, E]. The credit sells for about **$0.20** (`$2.99/15`). The audit framed margin as "positive only if C < $0.19"; on these numbers that is almost certainly true. The danger is not unit cost. It is (a) unbounded abuse of the unauthenticated endpoints [V], and (b) fixed fees on a $2.99 order. A merchant-of-record fee of 5% + $0.50 takes about 22% of $2.99 [S]. This also means the pricing is likely too low, and the pack size too small.
3. **Tax is an international launch issue, not a "low-medium" invoice issue.** Selling digital services to UK and EU consumers from India makes the seller (Phixl, if it uses Razorpay directly) responsible for VAT questions. The audit rated invoices Low-Medium (PAY-17). I rate the VAT/GST/consumer-law question **High** before pushing paid traffic from the UK and EU (§13).
4. **Do not use a cheaper "preview" model chain. Process once, preview, unlock.** The audit suggested cheaper chains for free trials. Because the full pipeline costs about two cents, a weaker preview saves almost nothing and lowers conversion. A full-quality result held behind a watermark and a size limit sells better, and unlocking costs no second GPU run.
5. **Face likeness is the trust issue in this category.** Consumer-facing explainers and Reddit-sourced questions describe AI restorations that make relatives "look like different people" [S]. The current pipeline sets CodeFormer fidelity to 0.3 [V]. Replicate's own parameter note says lower values favour quality and higher values favour fidelity to the input [S]. A likeness-first default and a visible control are the strongest differentiators available.

### 1.3 Where I disagree with the audit

| # | Audit position | My position | Basis |
|---|---|---|---|
| D1 | Unit economics unknown; margin positive "only if C < $0.19" (§8.2) | C is probably ≈ $0.02 at default inputs, so margin is not the limiting factor. Unbounded endpoints and fee structure are. | Replicate model pages [S]; endpoints re-read [V] |
| D2 | Model licences unknown (TD-19, #13) | CodeFormer is non-commercial under its published licence. Phase 0 blocker. | S-Lab licence text [S] |
| D3 | Free trial via cheaper chain with a weaker output (§14.2) | Process once with the full chain, watermark and shrink the preview, unlock on payment. | Cost spread is ~cents; conversion argument |
| D4 | Invoice compliance Low-Medium (PAY-17) | High for UK/EU sales. VAT, withdrawal-right consent and tax-correct receipts must exist before paid international traffic. | gov.uk guidance [S]; Razorpay MoR comparison [S] |
| D5 | Supabase anonymous sign-ins as the likely guest-AI path (§14.1) | No guest AI at launch. Anonymous auth is IP rate-limited and creates real users and storage objects. Use it only as a later, capped experiment. | Supabase docs [S] |
| D6 | Keyword landing pages per intent plus utility pages | Four restoration-intent pages. No separate utility landing pages at launch. | §12 |
| D7 | "Pro" flag controls watermark (PAY-11) | Agree it is wrong. I go further: the watermark must be a property of each **job output** derived from the ledger, never of the user. | §15 |
| D8 | Audit calls `$2.99 / 15` low-priced | Agree, and add that fixed fees make small packs structurally unprofitable on some payment routes. | §10 |

Where the audit is right, I keep its findings as given: SEC-01 to SEC-04, PAY-01 to PAY-10, the privacy-claim mismatch (SEC-08), and the "no guest AI until Phase 0 is closed" rule. I confirmed the following by reading the code again [V]: `refundCredit()` adds one credit for any logged-in caller with no job check; `startAIPrediction()` has no auth check, takes the model and input from the caller; `finalizeRestoration()` takes `userId` and `isPro` from the caller and fetches any URL; `initializePipeline()` does a non-atomic read-then-write and ignores the update result; the sitemap lists `/pricing` and `/refunds`; `public/gautma.txt` exists in the working tree; the pricing page shows a 50-credit plan with no checkout.

---

## 2. Existing Product Assessment

### 2.1 What the product is today

A working, competent happy path: sign-up, upload one image (≤5 MB, client-checked), four Replicate models run in sequence from the browser, a watermarked or clean PNG is stored in Supabase Storage, and a gallery shows results [V]. The landing page is visually coherent and the headline is strong. The audit is accurate on this.

### 2.2 What the audit means for the strategy

| Area | State | Strategic consequence |
|---|---|---|
| Access | Login-first; every CTA goes to `/login` | Time-to-value is the longest possible. Fix with the Photo Lab. |
| Cost control | Enforced mostly in the browser | No traffic growth (organic, ads, or referral) is safe until fixed. |
| Credits | Non-atomic, refundable by anyone, no ledger | Rebuild as ledger + atomic function (§15). |
| Payments | One purchasable pack; webhook not idempotent | Rebuild the payment path before adding packs. |
| Privacy | Claims contradict behaviour | Fix copy first (hours). Then implement real deletion. |
| Orchestration | Lives in a browser tab, no job record | Move to a server-owned job state machine. |
| SEO | One page, host mismatch, dead sitemap URLs, no JSON-LD | Cheap fixes now; content strategy later. |
| Analytics | GA loads before consent, no custom events | Replace with consent-aware, event-based measurement. |
| Licences | Not reviewed | Reviewed here in part; see §1.2. |

### 2.3 What I could not verify, and why it matters

The audit already lists these. I repeat the three that most affect the strategy:

1. **RLS policies on `profiles`.** If a logged-in user can `UPDATE` their own `credits` with the public key, every server-side fix is moot. Test this first.
2. **Replicate cost and failure rate.** Pull 30 days of spend and prediction count. Compute real cost per completed job including failures and retries.
3. **Search Console and GA data.** The product has existed about six months. That says nothing about authority. §12.7 lists the exact exports needed.

### 2.4 Domain: keep or replace?

Keep `www.phixl.online` **[R]**. A six-month-old domain with indexed pages has little to lose and nothing proven to gain from a move. A migration costs weeks of redirect work for an unknown asset. Choose one canonical host (`www`), 301 the apex, and fix sitemap, robots and canonical tags. Revisit only if Search Console shows a manual action or the name blocks trust in a target market.

---

## 3. International Market Opportunity

### 3.1 What I could and could not measure

| Item requested | Result |
|---|---|
| Monthly search volumes by country | **Not obtained.** Keyword Planner and Trends were not accessible. Third-party volume pages I found were not verifiable. I include none. |
| Google Trends seasonality | **Not obtained.** One vendor blog claims a 42% rise in scanning demand during a holiday week [S, vendor claim, unverified]. Treat seasonality as a hypothesis to test (§3.5). |
| Competitor pricing and positioning | Obtained in part (§4). |
| Human-restoration price anchors (US/UK) | Obtained (below). |
| Privacy and consumer-law frameworks | Obtained from official and law-firm sources (§13). |

### 3.2 Demand evidence that does exist

- **The search results page for "restore old photos" is crowded.** In my queries the first page mixed dedicated-domain tools (`restore-old-photos.com`, `restoreold.photos`, `restorephotos.me`), app store listings, Wondershare Repairit, VanceAI, Hotpot and many "best tools" listicles [S]. A six-month-old domain will not outrank these on head terms soon. The plan must lean on specific intents, the free Lab as a linkable asset, and trust.
- **Willingness to pay has a wide anchor range.** Human restoration is listed from about £9 for basic UK repair and £30 for colourisation [S], £19.99 as a UK high-street starting price [S], US artist-led services from $38 [S], and published guides citing $19–$60 per photo as specific offers, and $25–$500 as a range across providers [S]. AI tools charge cents to a few dollars (§4). The gap is the opportunity and the risk: customers will compare Phixl against both ends.
- **Memorial and urgent use cases exist** (funerals, anniversaries) [A]. These buyers need speed and likeness fidelity more than a low price. Validate with support emails and post-purchase surveys.

### 3.3 Market comparison

All priority rankings below are my judgement from the evidence above and the cost of entry. They are **[A]** until Keyword Planner and Search Console data exist.

| Market | Language / localisation | Competition evidence | Payment expectations | Privacy / consumer law | Priority |
|---|---|---|---|---|---|
| **United States** | English. US spelling. USD. | Densest competitor field; US human services start near $38 [S]. | Cards, Apple Pay, Google Pay. Razorpay documents Apple Pay for international buyers through its international gateway [S]. | State privacy laws (e.g. CCPA/CPRA "Do Not Sell/Share"). Face-geometry laws (e.g. Illinois BIPA) need legal review because face restoration touches faces. Sales tax on digital services varies by state. | **1** |
| **United Kingdom** | English. UK spelling. GBP. | Human services start from £9–£30 [S]; thinner AI field in my queries [A]. | Cards, Apple Pay, Google Pay. | UK GDPR; PECR cookies. The Data (Use and Access) Act 2025 loosened the consent rule for certain statistical cookies from 5 Feb 2026 [S]. UK VAT applies to digital services supplied to UK consumers [S]. | **2** |
| **Ireland** | English. EUR. | Small market [A]. | Cards. | EU GDPR and ePrivacy. Same content as UK/US with EUR prices. | **3** (cheap: same language) |
| **Netherlands** | English tolerated; Dutch improves conversion [A]. | Unknown. | iDEAL is the local method [A, verify on the chosen provider]. | EU. | 4 |
| **Germany** | German content needed for organic search. | Unknown. | PayPal, SEPA, Klarna are common [A, verify]. | Strictest privacy culture. A legal-notice (Impressum) page is a German requirement for commercial sites [A, verify with counsel]. | 5 (largest EU upside; highest localisation cost) |
| **France / Italy / Spain** | Native-language pages required. | Unknown. | Cards; local methods vary. | EU; French regulator (CNIL) publishes its own audience-measurement exemptions [A, verify]. | 6 |

**Recommendation [R]:** launch in English for US, UK and Ireland. Add EUR/GBP price display. Translate to German first (if Search Console impressions justify it), then Spanish (which also reaches US Spanish speakers). Do not translate to all EU languages upfront.

### 3.4 Commercial intent and use cases

| Use case | Intent | Commercial signal | Product implication |
|---|---|---|---|
| Restore one old family portrait | Transactional | High emotional value, one-off | Convert in first session; sell per photo. |
| Memorial / funeral photo | Transactional, urgent | Highest willingness to pay [A] | Fast result, likeness control, email receipt. |
| Genealogy / album project | Mixed | Many photos | Batch, bundle, history. |
| Fix faded colour print | Informational → tool | Largest free-tool overlap (levels fix much of this) | Free Lab delivers real value, AI sells the rest. |
| Colourise black-and-white | Transactional | Colourisation is the "wow" | Show an AI colour preview of **their** photo. |
| Prepare for print | Mixed | Needs resolution | Sell 4K / print-ready output. |

### 3.5 Seasonality hypotheses to test in Trends

Test the following with Google Trends, split by country, over 5 years **[A]**: Mother's Day (UK in March, US in May), Father's Day, year-end gifting, Remembrance/Memorial Day periods, and family-gathering weeks. If peaks exist, schedule guide content two to three months ahead and plan GPU budget caps accordingly.

### 3.6 Advertising market potential by region

Ad rates differ by country and category. I give no RPM claim here; §11 gives labelled hypotheticals. General expectation **[A]**: US ≥ UK > Western Europe > mixed global traffic. EU/UK traffic also adds consent-platform requirements (§11, §13).

---

## 4. Competitor Research

### 4.1 Comparison matrix

Evidence quality: **High** = vendor or official page read this session; **Medium** = third-party review citing prices; **Low** = indirect or not verified.

| Product | Positioning | Try before login? | Free limits | Paid model | Notable detail | Evidence |
|---|---|---|---|---|---|---|
| **Remini** | Mobile-first "one-tap" enhancer; faces and sharpness | App/web; account/app-store flow [A] | Daily free enhancements with watermark and ads (review) [S] | Weekly and monthly subscriptions. US App Store weekly plans cited at $4.99–$9.99, monthly $9.99 (Nov 2026) [S] | Review articles warn that weekly billing compounds [S] | Medium |
| **MyHeritage (In Color, Photo Enhancer, Repair)** | Genealogy ecosystem; "see your ancestors" | Free sign-up needed [S] | Several photos free, then subscription; logo watermark for non-subscribers [S] | Complete plan quoted $199 first year, $299 after [S, Medium] | Auto-detects faded colour vs black-and-white [S] | High (help pages) / Medium (price) |
| **VanceAI Photo Restorer** | Credit-based tool suite, 4K export | Online tool with free credits [S] | Three free monthly credits; some sources say 5 [S, conflicting] | Credit packs from about $4.95 for 100 credits; restorer costs 2 credits per download; repeat downloads of the same image charge once [S] | Credit logic is download-based | Medium |
| **Hotpot AI** | Cheap, indie-style, "freedom from Adobe subscriptions" | Reviews say usable without login [S, Medium] | Two free uses per day [S, Medium] | Premium: unlimited, private images, no ads [S, Medium] | Free service on the main restore page [S] | Medium |
| **Wondershare Repairit Online** | Part of a larger repair suite | Online | Claims 300 photos/month free; 300 MB files; auto-deletion after about 3 hours [S, vendor claim] | Subscription | Large content library of "without changing faces" articles [S] | Medium |
| **restoreold.photos** | Pay-per-photo, trust-first | Upload to compare | "From 40¢ a photo"; fail-check means no credit used; deleted in 24 hours; packs never renew [S] | Credit packs, monthly plan also available | HEIC accepted; about 2K output; one photo at a time [S] | High (page read) |
| **Fotor** | General editor with a restoration feature page | Feature page present | Not verified | Not verified | Not verified | **Low** |
| **Picsart** | Mobile creative suite | Not researched | — | — | — | **Low** |
| **Adobe Photoshop on the web / Express** | Editor; AI enhancer, generative credits | Browser tool; file ≤ 40 MB, JPEG/PNG/WebP [S] | Some AI features need generative credits [S] | Adobe subscription | Brand trust; not restoration-specific | Medium |
| **Human restorers** | Manual retouch | Request a quote | Free quote | £9–£30 (UK) to $38+ (US) per photo [S] | Slow (days), higher trust for hard damage | Medium |

### 4.2 Patterns

1. **Almost everyone lets you try before paying.** Even the gatekept ones (MyHeritage) offer several free photos after a free sign-up. A hard login wall with no sample is the outlier.
2. **Subscriptions dominate mobile apps; credits dominate web tools.** Photo restoration is a rare, bursty task. Weekly subscription traps generate bad reviews [S].
3. **The closest comparable is restoreold.photos.** It sells trust: pay per photo, no renewal, auto-delete in 24 hours, result checks. Its starting price (from $0.40 a photo) is about double Phixl's current $0.20 per credit, which suggests Phixl is under-priced, and its page shows which trust claims this category uses.
4. **Privacy claims are now table stakes** (3-hour or 24-hour deletion). They only work if true. Phixl's current claims are false [V].
5. **Face-fidelity worry is documented and unsolved by most vendors** [S].

### 4.3 Gaps Phixl can credibly occupy

| Gap | Why defensible | Cost to build |
|---|---|---|
| **Likeness-first restoration** with an identity-fidelity control and a face side-by-side | Directly answers the number-one trust fear [S]. Based on a parameter already in the pipeline [V]. | Low |
| **Proof of privacy by design**: the free Lab visibly sends nothing (verifiable in browser dev tools) | Competitors ask for faith. Phixl offers a check. | Low |
| **Honest "what we did" report** per photo (damage found, faces restored, colour added, resolution) | Raises perceived value; reduces refund friction. | Medium |
| **Pay-per-photo, no renewal, auto-refund on failure** | Matches how people actually buy; contrasts with weekly billing [S]. | Medium (needs ledger) |
| **Family and memorial workflows** (album batch, receipts, shareable private link) | Genealogy ecosystems are heavy; AI tools are single-photo. | Medium-High |

**Honest limit:** models are commodities and prices are easy to copy. The moat is trust, brand, organic content and workflow, not the pipeline. The architecture must keep switching costs for models low.

---

## 5. User Psychology and Conversion Strategy

### 5.1 Who arrives and why

A typical visitor lands from a search such as "restore old family photo" with **one** photo, often tied to a person (a grandparent, a deceased relative). They may not return. They fear three things: **the result will not look like the person**, **the photo will be misused or leaked**, **they will be tricked into a subscription**. They want to see that it works on their photo before committing.

### 5.2 Conversion framework: Show → Prove → Protect → Pay

| Stage | Visitor question | What Phixl does | Evidence of effect |
|---|---|---|---|
| **Show** (0–10 s) | "Is this for my kind of photo?" | Hero: one convincing real before/after + a drop zone. No login wall. | [A] to test |
| **Prove** (10–90 s) | "Does it work on *my* photo?" | Photo Lab improves their photo free, in the browser, instantly. | [A] |
| **Protect** (before upload) | "What happens to my photo?" | Plain-language privacy panel at the point of upload: what is sent, to whom, how long. | Required by §13 |
| **Wow** (post-sign-up) | "Is the AI worth it?" | Their own photo, AI-restored, with watermark and reduced preview. | [A] |
| **Pay** | "What exactly do I get for a credit?" | One-screen unlock: clean full-size, no watermark, print size, summary of what was done. Price shown in their currency. | [A] |
| **Keep** | "Can I do more?" | History saved; family bundle offer; email receipt. | [A] |

### 5.3 Answering the specific questions

1. **What should visitors see first?** A real before/after they can drag, plus the drop zone, plus one trust line. Not a login form.
2. **What builds trust?** Real examples with rights; named contact and company details; accurate privacy statements; visible refund-on-failure; no countdown timers or fake scarcity; no invented reviews. The US FTC's rule banning fake reviews and testimonials is a reason to use only genuine ones [A, verify].
3. **What motivates an upload?** Seeing the result on a sample first, and being told the free tools never upload.
4. **What causes hesitation?** Face changes, privacy, hidden billing, unknown quality, slow result. Each has a counter in §5.2.
5. **When to ask for registration?** After the free Lab result is downloaded or previewed, and only when the next step needs an account (AI restoration or saving). Never before download.
6. **When to introduce payment?** Only after the user has seen an AI preview of their own photo.
7. **What happens after a free result?** Download works. A calm panel offers "Restore damage, add colour, and keep faces true with AI" and an account.
8. **How to demonstrate premium AI?** Show the AI preview beside the Lab-edited version. The delta is the sales argument.
9. **How to present before/after?** A drag slider, labelled (not "AI" for Lab results), with a toggle to zoom on faces. Keep the original untouched on the left.
10. **How to raise perceived value?** A short "restoration report" (scratches repaired, faces restored, colour added, resolution), print-size guidance, and honest limits ("colours are plausible, not recorded history") — which restoreold.photos also states [S].

### 5.4 Abandonment points and responses

| Point | Likely cause | Response |
|---|---|---|
| Hero | Looks like generic AI spam | Real example; specific copy; no stock imagery |
| Drop zone | Fear of upload | "Stays on your device" until the user picks AI; show a network-free badge |
| Lab → account | "Why do I need an account?" | Account is for AI and saving only; download stays free |
| Sign-up form | Friction, email verification delay | Google sign-in; passwordless option; resume the photo after sign-in (§7) |
| Waiting for AI | Long wait, tab dependence | Show stages; allow leaving; email when ready (needs server jobs) |
| Preview | Watermark seen as a trap | Explain plainly: "Preview is shrunk and marked. Unlock gives the clean file." |
| Pricing | Pack of 15 too many for one photo | Offer "this photo" and small packs; no subscription |
| Checkout | Currency, trust, tax surprise | Local currency, tax-inclusive price shown, standard wallets |
| After payment | Balance not updated | Confirm via server state; show success instantly after webhook |

### 5.5 One-time visitor economics

Because many visitors buy once, optimise **first-session revenue**, not retention. Retention levers (email reminders, referral, album bundles) are secondary and need consent (§13).

---

## 6. Free Photo Lab Feature Strategy

### 6.1 Classification (do not mislabel)

| Class | Meaning | Examples |
|---|---|---|
| **Conventional image processing** | Deterministic maths on pixels | Levels, curves, sharpen, resize, tone |
| **Machine-learning-based** | A trained network, run locally or on a server | CodeFormer, DDColor, Real-ESRGAN, in-browser ONNX models |
| **Generative AI restoration** | Fills in missing content | Large-hole inpainting |

Sepia and toning are conventional. They are **not** colourisation. A greyscale image contains no hue information, so realistic colour needs a model that infers semantics. This matches the audit (§13.2).

### 6.2 Feasibility by feature

Technical statements below come from the audit, library documentation snippets I retrieved, and my own engineering judgement. **Bundle size and memory figures were not measured; verify in a spike before committing [U].**

| Feature | Class | Approach | Client-only? | Mobile | Output quality | Notes |
|---|---|---|---|---|---|---|
| Brightness, contrast, exposure, gamma, saturation | Conventional | Canvas 2D filters or WebGL shader; histogram-based auto-levels | Yes | Good | Good on faded scans | Cheapest, highest value |
| Auto-fix faded photo (auto-levels, white balance) | Conventional | Percentile stretch per channel; gray-world balance | Yes | Good | Visible on fades; not on damage | Core hook for the "faded photos" intent |
| B&W, sepia, warm/cool, vintage | Conventional | Colour matrices / gradient map | Yes | Good | Good | Label as "tone" |
| Sharpen | Conventional | Unsharp mask; amplifies noise and scratches | Yes | OK | Modest | Do not call "AI sharpen" |
| Basic denoise | Conventional | Median/bilateral; WASM if heavy | Yes | OK | Modest | Risk of plastic skin; keep strength low |
| Resize | Conventional | `drawImage` with high smoothing; Pica for Lanczos with Web Workers and WASM [S] | Yes | Good | Excellent downscale; upscale is interpolation only | Never sell upscale as "HD" |
| Compress | Conventional | `canvas.toBlob` with quality | Yes | Good | Good | |
| Convert JPG/PNG/WebP | Conventional | `canvas.toBlob` MIME types | Yes | Good | Lossless where format permits | Check Safari's encoder support [U] |
| Crop, rotate, flip | Conventional | Canvas transforms | Yes | Good | Lossless-ish | Honour EXIF orientation |
| HEIC input | Format decode | `heic2any` or libheif WASM, loaded lazily [S] | Yes | Heavy | n/a | iOS often supplies JPEG to web forms; test [U] |
| Before/after | UI | Already in repo (`react-compare-slider`) [V] | Yes | Good | n/a | Reuse |
| Dust/spot removal (manual) | Conventional | Brush + patch-based clone/heal; OpenCV.js inpaint is possible but large [U] | Yes | Medium (touch precision) | Good on small spots, poor on large damage | Valuable for SEO; also shows why AI is needed |
| Manual scratch marking | Conventional | Mask paint + inpaint | Yes | Medium | Mixed | Defer; high effort |
| B&W toning for sepia fade | Conventional | Colour curves | Yes | Good | Good | |
| In-browser neural colourise / restore | ML | ONNX Runtime Web / WebGPU; model files tens to hundreds of MB [A] | Possible | Poor on low-end phones | Below server pipeline [A] | **Do not build now.** Research later. |

### 6.3 Device limits you must design around

- **Canvas size on iOS Safari.** Multiple reports cite a total canvas area limit of 16,777,216 pixels (about 4096×4096) on iOS Safari, with newer notes citing higher figures; sources conflict [S, Medium]. Plan for a safe working size (for example a long edge of about 4,000 px) and downscale on load, keeping the original file for download-as-is operations. Test on real iPhones.
- **Memory.** A decoded 12-megapixel RGBA image is about 48 MB before copies. Keep one working buffer, process in a Web Worker with `OffscreenCanvas` where supported, release object URLs.
- **Colour space and EXIF.** Canvas output strips EXIF. State this to users.
- **Bundle.** Load the Lab as a lazily imported client island. No Lab code on the marketing home bundle beyond the drop zone.

### 6.4 Server cost of the Lab

None per use. Cost = page and JS bytes served from the CDN (§16). No uploads, no database writes, no AI calls.

### 6.5 Ranking of candidate tools

Scores: 1 (low) to 5 (high). They are my judgement **[A]** to be revised with Search Console and Lab analytics.

| Tool | User value | Search potential | Effort (5 = easiest) | Zero-cost | Conversion potential | Mobile | Total | Ship in |
|---|---|---|---|---|---|---|---|---|
| Auto-fix faded photo | 5 | 4 | 4 | 5 | 5 | 5 | **28** | Launch |
| Brightness / contrast / exposure / saturation | 4 | 3 | 5 | 5 | 3 | 5 | **25** | Launch |
| B&W / sepia / warm-cool tone | 3 | 3 | 5 | 5 | 4 | 5 | **25** | Launch |
| Crop / rotate / flip | 3 | 2 | 5 | 5 | 1 | 5 | **21** | Launch (basic) |
| Resize | 4 | 3 | 4 | 5 | 2 | 5 | **23** | Launch |
| Compress | 3 | 3 | 5 | 5 | 1 | 5 | **22** | Launch |
| JPG/PNG/WebP convert | 3 | 3 | 5 | 5 | 1 | 5 | **22** | Launch |
| Before/after + download | 5 | 1 | 5 | 5 | 5 | 5 | **26** | Launch |
| Light sharpen | 3 | 3 | 4 | 5 | 3 | 4 | **22** | Launch (low strength) |
| Dust/spot cleanup (manual) | 4 | 4 | 2 | 4 | 4 | 3 | **21** | Phase 2b |
| HEIC input | 3 | 2 | 3 | 5 | 2 | 4 | **19** | Phase 2b |
| Basic denoise | 3 | 2 | 3 | 5 | 2 | 4 | **19** | Phase 2b |
| Manual scratch mask repair | 4 | 3 | 1 | 4 | 4 | 2 | **18** | Later |
| In-browser neural colourise | 4 | 4 | 1 | 4 | 3 | 1 | **17** | Research only |

### 6.6 Recommended shortlist and cannibalisation test

**Launch shortlist [R]:** Auto-fix faded photo, levels/contrast/exposure/saturation, tone (B&W, sepia, warm, cool), crop/rotate/flip, resize, compress, format convert, light sharpen, compare, download.

**Do these free tools weaken the paid product?** The test is whether the free output can substitute for the paid output.

- Levels, tone, crop, resize, compress, convert: **no substitution**. They do not repair tears, rebuild faces or add realistic colour.
- Auto-fix faded: a **partial** substitute for users whose only problem is fading. That is the correct trade: it earns trust and the tool earns links; users with real damage still need AI.
- Manual spot removal: partial substitute for small defects, requires effort. Acceptable.
- Rule: do not give away a server-side or in-browser neural restoration for free.

**Free tier must be genuinely useful, not a demonstration:** the Lab output is a complete, downloadable photo, with no watermark and no nag.

---

## 7. Guest User Journey

### 7.1 Evaluation of the proposed 13-step flow

The proposed flow is sound. These are the changes I recommend.

| Step in your proposal | Verdict | Change |
|---|---|---|
| 1–6: open site, Lab, upload locally, edit, preview | Keep | Allow the hero drop zone to hand the file to the Lab with no upload. |
| 6: download | Keep, ungated | **Download must not require registration or an email.** Gating download converts a free tool into a lead trap, hurts trust, and weakens the organic link value of the Lab. |
| 7: optional registration CTA | Keep, context-aware | Show after the result is ready or downloaded, tied to a concrete benefit: AI restoration and saving. |
| 8–9: register, grant 2–3 credits | Modify | Grant **two AI previews**, not two credits. See §9.3. Gate on verified email and Turnstile. |
| 10–11: dashboard, save and history | Keep | Carry the user's in-progress photo across sign-up (§7.3). |
| 12–13: buy credits, advanced AI | Keep | Show unlock on the user's own preview. |

### 7.2 Value exchange for registering

A visitor registers because the next step needs an account, not because we want an email address. The exchange must be explicit at the point of the prompt:

> *"Want to repair the scratches and add colour? Create a free account. We will keep this photo, run the AI restoration, and show you a preview. You pay only if you want the full-size clean file."*

No email is requested for download. No marketing opt-in is pre-ticked (§13).

### 7.3 Moving an image from browser memory to an authenticated account

| Question | Recommendation | Reasoning |
|---|---|---|
| Is IndexedDB appropriate? | **Yes, as a short-lived stash with a time-to-live**, plus an in-memory path for same-tab flows. | IndexedDB stores Blobs and survives an OAuth redirect in the same browser profile. It is not durable: Safari may evict script-writable storage after periods of site inactivity [A, verify current WebKit policy], private browsing can restrict it, and quota is limited. Treat it as a convenience, never as the only copy. |
| What to stash | The original `File` (not the edited canvas), the edit recipe (a small JSON of adjustments), and a content hash. | Re-applying a recipe is cheaper and keeps the original for AI. |
| Preserve across OAuth? | Write the stash before redirecting. Put only an opaque stash ID in the OAuth `state` or a first-party cookie. After the callback, read the ID, fetch the Blob, upload. | Never put image data or personal data in URLs. |
| Email/password sign-up | No redirect, so keep it in memory. If email verification opens in another browser or device, the stash is lost. Show a clear "download your photo now" fallback. | Honest limits beat silent loss. |
| Transfer to authenticated storage | After sign-in, the server returns a **signed upload URL** to a private bucket path. The client uploads the original directly. | Keeps large files off server memory. |
| Avoid duplicate uploads | Compute SHA-256 in the browser; send it with the upload request. Server uses a unique key `(user_id, sha256)` and returns the existing asset if present. | Idempotent under retries and double clicks. |
| Ownership | Path is `{user_id}/…`. Storage policies use `auth.uid()`. The server never trusts a client-supplied user ID. | Closes the audit's SEC-04 and SEC-16 patterns. |
| Storage cost control | Client-side downscale to the pipeline's input cap before upload (e.g. long edge ≤ 2,000 px [A]). Delete originals on a schedule (§13). Do not store guest data server-side at all. | Cuts egress and GPU time. |
| Guest abuse | Guests have **no** server-side capability: no upload, no AI. Abuse surface is the registration step (§15.4). | The strongest control is not offering a server action to guests. |

### 7.4 Journey sequence

The guest flow and registration handoff are drawn in §14 (diagrams 3 and 4).

---

## 8. Registration and Dashboard Strategy

### 8.1 Registration

| Decision | Recommendation |
|---|---|
| Methods | Google OAuth and email (password or magic link). Both already exist or are cheap [V]. |
| Verification | Verified email required **before** intro previews are usable. |
| Bot defence | Cloudflare Turnstile (or hCaptcha, already used on the contact form [V]) on sign-up and the first job. |
| Intro grant | Two previews, configurable in a server-side config row, with a global daily cap on grants. |
| CTA target | "Try AI restoration" goes to `/register` (the audit's recommendation 2.3). Keep "Log in" as secondary. |
| Password reset | Required (missing today [V]). |
| Session | Keep `getUser()` for authorisation. Stop calling it in the root layout for public pages (§14, Layer 1). |
| Account deletion and export | Required (§13). |

### 8.2 Dashboard

| Area | Content | Notes |
|---|---|---|
| Restore | Upload, options chips (damage, faces, colour, print size), likeness slider, cost shown before start | Cost shown as credits and, for unlock, as money in the user's currency |
| Jobs | Status list with stage names; "email me when ready" | Works if the tab closes |
| Library | Saved previews and unlocked results, with delete | Retention date visible per item |
| Credits | Balance, expiry rules, purchase, history from the ledger | Balance is derived (§15) |
| Orders | Payments with tax-correct receipts | Server-generated PDF |
| Settings | Marketing consent toggle, export my data, delete my account | Required by §13 |

### 8.3 What not to build in the dashboard

No ads (§11). No upsell banners over the photo. No dark patterns on deletion.

---

## 9. Premium AI Restoration Strategy

### 9.1 Is the four-model chain right for every photo?

No. Evidence in the code [V]: scratch repair, CodeFormer (fidelity 0.3, 2× upscale), DDColor (always) and Real-ESRGAN (4×, face enhance) run for every image. The audit infers a ~8× compound linear scale [I]. Three consequences:

1. **Quality, not money, is the main reason to be selective.** Published per-run estimates are about $0.010 (damage repair) [S], $0.005–$0.008 (CodeFormer, varying by page) [S], $0.001 (DDColor) [S] and $0.002–$0.006 (Real-ESRGAN, variants) [S]. That sums to roughly **$0.02** at default inputs [E]. Selective execution saves cents. It prevents defects: recolouring a colour photo, over-sharpening, and changing faces.
2. **The compounding upscale is the real cost and quality risk.** GPU time scales with pixels. An 8× linear scale is 64× the pixels. Cap input size and total output size. This is likely where actual cost per job departs from the published estimate [A, verify in the dashboard].
3. **Per-operation pricing is not justified by cost.** DDColor costs roughly a tenth of a cent. Price **outcomes** (Standard, Print-ready), not model calls.

### 9.2 Recommended pipeline design

| Stage | Run when | Skipped when | Default |
|---|---|---|---|
| Analyse (client-side, free) | Always | — | Compute: greyscale vs colour (chroma statistic), approximate sharpness, size, faces present (browser face detector if available [A]) |
| Damage / scratch repair | Visible damage indicated, or user selects | Clean scan | Auto, user can override |
| Face restoration | Faces detected or user selects | No faces | Fidelity default raised to favour likeness [R], slider exposed |
| Colourisation | Greyscale/sepia input and user wants colour | Already colour | Opt-in toggle, preview with and without |
| Upscale | User wants print size; input below target | Already large | 2× standard, 4× print-ready, capped output |
| Output | Always | — | Standard: JPEG/WebP at about 2K. Print-ready: PNG or high-quality JPEG up to a cap. Stop forcing large PNGs [V]. |

### 9.3 Preview-then-unlock

1. Run the pipeline **once** at the output quality the user's chosen outcome requires.
2. Store the clean result in a **private** bucket.
3. Serve a **preview**: reduced size (long edge about 1,280 px [A]) with a watermark applied to the preview only.
4. **Unlock** spends one credit, then issues a short-lived signed URL for the clean file. No second GPU run.

Why this over the audit's "cheaper chain": the preview is the sales argument; a worse preview costs the sale to save about a cent. Why not give a free clean first result: it removes the incentive to pay for one-time visitors. Treat the two as A/B arms (§17.5).

### 9.4 Failed jobs, refunds and repeated requests

| Case | Rule |
|---|---|
| Replicate returns `failed`/`canceled`, or timeout | Server marks the job failed and writes **one** refund ledger entry keyed by the job ID (unique constraint). No client call involved. |
| Output is poor (user complaint) | One free re-run with different settings per job. Costs about $0.02 [E], far less than a refund or a support thread. |
| User re-submits the same photo with the same settings | Idempotency key and content hash return the existing job. No second debit. |
| Rapid duplicate clicks | One in-flight job per user per asset. |
| Chargeback / payment refund | Reverse the ledger entries from that payment. If the balance goes negative, restrict new jobs and flag the account. |
| Preview unlocked, user disputes | Refund through the payment provider per the published policy; ledger reversal. |

### 9.5 Batch and family packages

Not at launch. Prerequisites: server jobs, webhook-driven chaining, concurrency caps, and ZIP download. Design for it by making a job a row, so a batch is N jobs with a `batch_id`. Offer "family album" as a priced pack (e.g. 10 or 30 photos) once demand is evidenced.

### 9.6 Quality and licence gates before scaling

1. **Licence:** resolve CodeFormer (§1.2). Evaluate alternatives with permissive licences, and confirm the licence of the damage-repair model.
2. **Likeness evaluation:** build a small private set of real old photos with known faces. Compare outputs at several fidelity values. Choose a default by review, not by taste.
3. **Pin all model versions** (the audit notes `real-esrgan` is unpinned [V]).
4. **Moderation:** decide policy for sexual, violent and child-related content and for impersonation. The site claims "deepfakes technically restricted" but no code does that [V]. Remove the claim or implement the control.

---

## 10. Credit and Pricing Architecture

### 10.1 Price evidence (not decisions)

| Reference | Price | Source quality |
|---|---|---|
| Phixl today | $2.99 for 15 credits ≈ $0.20/credit (only pack sold) | [V] |
| restoreold.photos | from $0.40 per photo, packs do not renew | [S] page read |
| VanceAI | about $4.95 for 100 credits, restorer = 2 credits per download ≈ $0.10 | [S] reviews |
| Remini | weekly subscriptions $4.99–$9.99; monthly $9.99 | [S] reviews |
| MyHeritage Complete | $199 first year, $299 after | [S] review |
| Human services | £9–£30 (UK), $19–$60 typical offers, $38+ (US artist-led) | [S] |

Phixl is at the cheap end of AI tools and far below human services. That is not a position to defend by default; it is a number to test.

### 10.2 Unit-economics formulas

Let:
- `P` = amount the customer pays (price shown).
- `t` = share of `P` that is tax remitted (zero if the provider handles it inside its fee; otherwise e.g. VAT included in the price).
- `p` = percentage payment fees; `F` = fixed fee per order.
- `N` = credits in the pack; `u` = fraction of credits actually used (breakage = 1 − u).
- `C` = real AI cost per completed job, including failed attempts and retries amortised; `S` = storage, egress and email per job.
- `r` = refund and chargeback reserve (fraction of `P`).
- `m` = target contribution margin (fraction of `P`).

```
Contribution per order   = P·(1 − t − p − r) − F − N·u·(C + S)
Contribution margin      = Contribution per order / P
Minimum viable price     P_min = ( F + N·u·(C + S) ) / ( 1 − t − p − r − m )
Break-even AI spend cap  per signup (for free previews) = expected conversion rate × expected contribution per paying customer
```

### 10.3 Worked examples — **hypothetical inputs, for method only [E]**

Shared inputs: `N = 10`, `u = 0.9`, `C + S = $0.06` (about 2.5–3× the published ≈$0.02, to leave room for retries, larger inputs and failed runs), `r = 0.03`, `m = 0.60`.

| Route | `p` | `F` | `t` | `P_min` | Reading |
|---|---|---|---|---|---|
| A. Direct gateway, price tax-free | 0.06 | $0 | 0 | **$1.74** | Fees at the upper end of Razorpay's published all-in range of about 4–6% for international cards [S] |
| B. Merchant of record | 0.05 | $0.50 | 0 (inside fee) | **$3.25** | Headline MoR fee 5% + $0.50 [S] |
| C. Direct gateway, UK VAT-inclusive price | 0.06 | $0 | 0.167 (20/120) | **$3.77** | Same cost base; VAT share removed from `P` |

Same method on today's pack ($2.99 for 15 credits, `u = 0.9`, `C + S = $0.06`): route A contribution ≈ $1.91 (64%), route B ≈ $1.44 (48%). The product is not unprofitable. The risk is that a small order carries a large fixed fee on MoR routes, and that VAT erodes a "tax-free" price on direct routes.

**What to do with this [R]:** replace the unverified `C` with the real figure from the Replicate dashboard (`30-day spend ÷ completed jobs`) and re-run the table. Then set packs by `P_min` plus price tests, not by feel.

### 10.4 Credit model

| Element | Recommendation |
|---|---|
| Unit | One credit = one **outcome unlock**, not one model call. |
| Outcomes | Standard (about 2K output) = 1 credit. Print-ready (4K) = 2 credits [A to test]. Batch via pack, not per-job discount. |
| Intro grant | Two **previews**, not credits (§9.3). |
| Packs | Test three cells (small / medium / family) against `P_min`. Include a "just this photo" option. Do not publish packs the checkout cannot sell [V]. |
| Currency | Show USD, GBP, EUR prices at checkout. Decide tax-inclusive display for UK/EU. |
| Expiry | Prefer no expiry or a long one (e.g. 24 months). Consumer-protection rules in the UK/EU should be checked before introducing expiry [A, counsel]. |
| Subscriptions | Not at launch. Usage is bursty. Evaluate only for archivists after evidence. |
| Referral | Later, only after the ledger exists and abuse controls are tested. |

### 10.5 Price-test hypotheses (not final prices)

Run on live traffic only after Phase 5, with a ledger that can attribute revenue by cell:

| Cell | Hypothesis |
|---|---|
| Single unlock "this photo" vs small pack | Single raises first-session conversion; pack raises order value. |
| Per-photo price near the AI-tool range vs near the human-service floor | Position as "pro-quality, cheaper than a retoucher" may support a price well above $0.20 per photo [A]. |
| Local-currency display | Reduces checkout drop-off in the UK and EU [A]. |

### 10.6 Closing the audit's credit and payment holes

The target design makes these classes of defect impossible by construction (details in §15):

- The browser never calls a function that creates cost or credit.
- Credit changes happen only inside database functions with row locks and unique keys.
- Payments are recorded once per provider payment ID; credits come from a server-stored order, not from `notes`.
- Refunds happen only server-side, once per job.

---

## 11. Advertising and AdSense Monetization

### 11.1 Publisher platform vs acquisition platform

AdSense **pays Phixl** to show ads on Phixl's pages. Google Ads **costs Phixl money** to bring visitors. They are separate decisions. This section covers only the first.

### 11.2 Eligibility and policy findings

| Topic | Finding |
|---|---|
| General eligibility | Google's help page says content must be high-quality, original, and attract an audience [S]. |
| "Screens without publisher content" | A policy bans Google-served ads on pages with little or no publisher content and says "dead end" screens (thank-you, log-in, exit, error pages) must not carry ads [S]. A tool UI whose visible content is a drop zone and buttons is at risk. |
| Tool-site approval | A Google Community answer from 2023 says tool-style sites are rarely approved unless they have significant organic traffic [S, anecdotal, one volunteer reply; weak evidence]. Treat as a risk signal, not a rule. |
| Required pages | Privacy policy, contact, about. Phixl has privacy, terms, refund and contact [V]; add an about/company page. |
| Consent in the EEA, UK, Switzerland | Google's EU user-consent policy requires disclosures and consent where legally required, and personalised ads require a Google-certified consent management platform (CMP) [S]. |
| Policy on accidental clicks | Do not place ads near buttons where mis-clicks occur (consistent with Google's invalid-activity rules; also your own instruction). |
| Sensitive subject matter | Photos of deceased relatives and children raise brand-safety and user-trust concerns even where policy allows ads [A]. |

### 11.3 Placement assessment

| Placement | Policy eligibility | UX | Revenue potential | Conversion impact | Privacy | Complexity | Verdict |
|---|---|---|---|---|---|---|---|
| A. Photo Lab landing | Risky: tool UI, thin text | Distracting | Low | **Negative** | Consent needed in EEA/UK | Low | **No** |
| B. Free-tool result page | Dead-end/result screen risk | Ad beside Download invites mis-clicks | Low | **Negative** | Same | Low | **No** |
| C. Educational blog articles | Eligible if original and useful | Good if placed between sections | Best of the options | Low harm | Consent | Medium | **Yes, later** |
| D. Restoration guides | Same as C | Good, can carry a restoration CTA | Same | Low harm | Same | Medium | **Yes, later** |
| E. Utility pages (resize, convert) | Thin, high competition | Poor | Low | Not relevant | Same | Low | **No** |
| F. Logged-in dashboard | Account screens may count as no-content | Poor, interrupts paying users | Low | **Negative** | User data and ads mix poorly | Medium | **No** |
| G. AI processing screen | Waiting screen | Emotional moment, risky | Low | **Negative** | Ads beside private photos | Low | **No** |
| Homepage | Possible but weak | Competes with CTA | Low | **Negative** | Consent | Low | **No** |

### 11.4 Terms

| Term | Meaning |
|---|---|
| Page views | Page loads. Page RPM = estimated earnings ÷ page views × 1,000 [S]. |
| Impressions | Ads served. Impression RPM = earnings ÷ impressions × 1,000 [S]. |
| Fill rate | Share of ad requests that return an ad. |
| Session depth | Pages per session; more pages raise revenue per session. |
| Viewability | Share of impressions actually seen; affects bids. |
| Geography | Rates differ by country; EEA/UK also require CMP and may lose personalised-ad value when users decline consent [A]. |

### 11.5 Illustrative revenue scenarios — **hypothetical, not guaranteed [E]**

Formula: `Revenue = Page views × Page RPM ÷ 1,000`.

Inputs are **my assumptions**. For context, one third-party summary of Google's calculator cites category page RPMs of roughly $1–$4.50 for audiences in the Americas [S, secondary source]. I use wider bands.

| Traffic profile | Low RPM | Mid RPM | High RPM |
|---|---|---|---|
| US-heavy | $1.50 | $3.00 | $6.00 |
| UK-heavy | $1.20 | $2.50 | $5.00 |
| European mix | $0.80 | $1.80 | $3.50 |
| Mixed international | $0.60 | $1.50 | $3.00 |

Monthly revenue (USD):

| Monthly page views | US low / mid / high | UK low / mid / high | Europe low / mid / high | Mixed low / mid / high |
|---|---|---|---|---|
| 10,000 | 15 / 30 / 60 | 12 / 25 / 50 | 8 / 18 / 35 | 6 / 15 / 30 |
| 50,000 | 75 / 150 / 300 | 60 / 125 / 250 | 40 / 90 / 175 | 30 / 75 / 150 |
| 100,000 | 150 / 300 / 600 | 120 / 250 / 500 | 80 / 180 / 350 | 60 / 150 / 300 |
| 500,000 | 750 / 1,500 / 3,000 | 600 / 1,250 / 2,500 | 400 / 900 / 1,750 | 300 / 750 / 1,500 |

These figures ignore the cost of earning the traffic and of consent tooling, and they assume ads only on eligible pages, which are a subset of total page views.

### 11.6 Is advertising worth it versus direct conversion?

Compare revenue **per 1,000 sessions**. Assume 1.5 page views per session **[A]**.

| Source | Calculation | Result per 1,000 sessions |
|---|---|---|
| Ads, US mid | 1,000 × 1.5 × $3.00 ÷ 1,000 | **$4.50** |
| Ads, mixed low to US high | $0.60 to $6.00 RPM | **$0.90 to $9.00** |
| Direct, pessimistic: 0.05% pay, $6 net | 1 × 0.5 × $6 | **$3** |
| Direct, base: 0.14% pay, $6 net | 1.4 × $6 | **$8.40** |
| Direct, strong: 0.40% pay, $6 net | 4 × $6 | **$24** |

Break-even paid conversion at US mid RPM and $6 net per customer: `$4.50 ÷ $6 ÷ 1,000 sessions = 0.075%`. If Phixl converts better than about 0.08–0.15% of sessions, direct payment beats ad income per session. Ads and payments are not strictly exclusive, but ads on pages that carry the payment funnel reduce both trust and conversion.

**Decision [R]:**
1. Do not apply for AdSense before Phase 6 content exists.
2. When guides have meaningful organic traffic (revisit near 50,000 monthly page views of text pages [A]), test AdSense on **guide pages only**, behind a certified CMP, with no ad in the Lab, results, dashboard or checkout.
3. Prefer a cookieless approach to the product pages so the CMP only affects guide pages.
4. Review alternatives (premium ad networks such as Mediavine, Raptive, Ezoic) when traffic qualifies; their thresholds change, so verify before planning [U].
5. **Affiliate** links (flatbed scanners, scanning services, photo books, frames) fit the guides and the audience, need FTC/ASA-style disclosure and are unproven in revenue [A].

---

## 12. SEO and Organic Acquisition

### 12.1 What to build on

The domain is about six months old [A per brief]. I assume neither strength nor weakness. The first deliverable is the existing-domain assessment (§12.7), not a content plan.

### 12.2 Intents and page decisions

I did not measure volumes. The decisions below rest on intent distinctness and competitiveness observed in the SERP snippets [S].

| Intent | Dedicated page? | Reason |
|---|---|---|
| Restore old photos online | **Yes: `/restore-old-photos`** (hub, tool + AI) | Primary commercial intent. Head term is crowded; this page converts and links the cluster. |
| Colourise black-and-white photos | **Yes: `/colorize-black-and-white-photos`** | Distinct intent, strong visual proof, AI-only product. |
| Repair damaged / scratched photos | **Yes: `/repair-damaged-photos`** | Distinct damage vocabulary (tears, creases, water). |
| Fix faded photographs | **Yes: `/fix-faded-photos`** | The free Lab genuinely solves much of this, giving a high-quality page and a path to AI. |
| Free photo restoration / enhancer | **No separate page**: handle on `/restore-old-photos` and `/photo-lab` | Avoid near-duplicates. |
| Photo sharpening, resize, compress, convert | **No landing page at launch**. Tools live inside `/photo-lab`. A `/photo-tools` hub is optional. | Dominated by large utility sites; weak match for the restoration audience; thin-page risk. |
| Family / historical photo restoration | Cover inside guides and use-case sections | Avoid doorway pages. |

**Google's scaled-content policy matters here.** It targets many pages made mainly to manipulate rankings, however they are produced [S]. Four intent pages with unique examples, copy and tools are fine. Fifty keyword variants are not.

### 12.3 Proposed site map

```
/                          Home
/photo-lab                 Free Photo Lab (client island)
/restore-old-photos        Hub: AI restoration + Lab
/colorize-black-and-white-photos
/repair-damaged-photos
/fix-faded-photos
/pricing                   Real pricing page (the sitemap already lists it, but the route does not exist [V])
/examples                  Before/after gallery, by damage type
/guides/                   Content cluster (below)
/privacy  /terms  /refund-policy  /about  /contact
```

### 12.4 Content cluster

| Pillar | Supporting guides | Links to |
|---|---|---|
| How to scan old photos (resolution, glare, flatbed vs phone) | Scanning prints vs negatives; fixing glare; handling fragile prints | `/restore-old-photos`, `/photo-lab` |
| How to restore a damaged photo | Tears and creases; water damage; mould and spots | `/repair-damaged-photos` |
| How to fix faded photos | White balance and levels; reviving colour prints | `/fix-faded-photos` (free tool) |
| How to colourise a historical photo (and what is accurate) | Colour accuracy and history; dating a photo from clothing | `/colorize-black-and-white-photos` |
| Preserve family photos | Storage; labelling; building a digital archive for genealogy | `/photo-lab`, `/pricing` |
| Case studies | Consent-based before/after stories | `/examples` |

Write guides from real experience with Phixl results. That supports Google's helpful-content expectations, and it supplies the text that AdSense needs later.

### 12.5 Technical SEO

| Area | Action |
|---|---|
| Rendering | Make public pages static or cached. Remove per-request user lookups from the root layout [V]. |
| Canonical host | One host; 301 the other; consistent `metadataBase`, sitemap and robots (currently mismatched [V]). |
| Sitemap | Only real URLs. |
| Structured data | `Organization`, `WebSite`, `BreadcrumbList`, `WebApplication`/`SoftwareApplication` for the Lab. FAQ and HowTo rich results are restricted or retired for most sites, so use them for semantics, not as a ranking lever [A, verify in Search Central]. |
| International | Start with one English site. Add `hreflang` for `en-US`/`en-GB`/`en-IE` only when the pages differ in a user-visible way (spelling, price, currency). Do not duplicate pages just to flip a locale tag. Translate for Germany only after evidence. |
| Core Web Vitals | Hero image under 150 KB at the displayed size, no JS-gated LCP element, lazy-load Lab code. |
| Images | Real examples, descriptive alt text, `ImageObject` only if useful. |
| Noindex | `/login`, `/register`, `/dashboard/*`. |

### 12.6 Link and community acquisition (ethical)

- The Lab is the linkable asset: "free, private, no upload." Pitch to genealogy blogs, library and historical-society newsletters, and photo-preservation communities [A].
- Share honest case studies in photo-restoration and genealogy communities where self-promotion is allowed. Read each community's rules first. Do not seed fake reviews.
- Offer to restore a small number of photos for local archives in exchange for a credited link [A].

### 12.7 Existing-domain assessment: exact data needed

| Data | Where | Export | Purpose |
|---|---|---|---|
| Indexed pages and reasons for non-indexing | Search Console → Pages | Page indexing report | Confirms indexation and canonical issues |
| Impressions, clicks, CTR, average position | Performance report (last 16 months), filter by Web | By query, page, country, device | Baseline demand and winnable queries |
| Organic landing pages | Performance → Pages | | Which pages earn anything |
| Country distribution | Performance → Countries | | Prioritises US/UK/EU |
| Backlinks and referring domains | Search Console → Links; a link index such as Ahrefs or Semrush if available | CSV | Authority evidence |
| Core Web Vitals | Search Console and field data in PageSpeed Insights | | Experience signals |
| Redirect behaviour | `curl -I` on apex and `www` | | Confirms canonical host |
| Manual actions / security issues | Search Console | | Rules out penalties (the exposed credentials file may be flagged) |
| Keyword demand | Keyword Planner (free with an Ads account), Trends for seasonality by country | | Fills the volume gap in §3 |

**Do not** claim authority until these exist.

---

## 13. Privacy and International Compliance

This is a design brief. **Qualified legal review is required** for every item marked "counsel".

### 13.1 First fix the claims

The audit found marketing claims that the code contradicts [V]: "Originals never stored", "Auto-Deleted", "100% Private", and "deepfakes technically restricted". Replace them immediately with statements that describe real behaviour, and make behaviour match as the architecture lands. A truthful statement is possible, for example: *"Free Photo Lab edits never leave your device. For AI restoration we upload your photo to a private store, process it with our AI provider, and delete the original [N] hours after processing."* Replicate's documentation says API prediction inputs, outputs and logs are removed after an hour by default [S], so the provider-side claim is supportable once verified on the account.

### 13.2 Framework by jurisdiction

| Topic | United States | United Kingdom | EU / EEA | India (operator) |
|---|---|---|---|---|
| Core law | State privacy laws (e.g. CCPA/CPRA) and others; face-geometry statutes such as BIPA need review | UK GDPR, Data Protection Act 2018, PECR, amended by the Data (Use and Access) Act 2025 [S] | GDPR, ePrivacy | DPDP Act 2023 and Rules 2025. Board provisions in force Nov 2025; consent-manager provisions Nov 2026; most substantive duties from about 13 May 2027 [S] |
| Cookies / tracking | Notice and opt-out for sale/sharing; "Do Not Sell" link exists on site [V] | Consent needed with limited exceptions. The 2025 Act added an exception for sole-purpose statistical cookies, in force 5 Feb 2026 [S] | Consent generally required for non-essential cookies | Notice and consent for personal data processing |
| Ads | Opt-out signals | Certified CMP for personalised ads [S] | Certified CMP [S] | — |
| Representative | — | UK representative may be required for a non-UK controller targeting UK users [A, counsel] | EU representative may be required for a non-EU controller targeting EU users [A, counsel] | — |
| Consumer protection | State UDAP; FTC rules on reviews and endorsements [A] | Consumer Contracts Regulations: cancellation rights for digital services with consent and acknowledgement provisions [A, counsel] | Consumer Rights Directive: 14-day withdrawal for services, with express consent and acknowledgement needed to start performance within it [A, counsel] | Consumer Protection Act |
| Tax | State sales tax on digital services varies [A] | UK VAT applies to digital services supplied to UK consumers [S] | VAT in the consumer's member state; OSS non-Union scheme may apply [A, counsel] | GST on exports of services; FIRC/eFIRC for foreign receipts [S] |

### 13.3 Personal photos: sensitive by default

- **Faces are personal data.** Whether face restoration counts as biometric processing depends on law and technique. Restoring pixels is different from identifying people, but statutes such as BIPA make this a counsel question [A].
- **Children and deceased relatives.** Children's images need extra care and the Indian Act places stricter duties on children's data [S, summary]. Deceased persons are generally outside GDPR but living relatives in the same photo are not [A, counsel]. Terms should require that the uploader has the right to upload.
- **No model training on user photos.** State it, and make it true. Ensure the provider settings and contracts agree.
- **Moderation and reporting.** Define handling for illegal content (including child sexual abuse material), takedown and law-enforcement requests. Hosting providers have notice-and-action duties in some regimes [A, counsel].

### 13.4 Recommended privacy-first design

| Decision | Recommendation |
|---|---|
| Default visibility | **Private by default.** No public URLs for user images. |
| Storage | Private buckets. Signed URLs with short expiry (minutes) for Replicate input; signed URLs for download. |
| Original retention | Delete the original 24 hours after the job ends (re-run window) [A, set by counsel and cost]. |
| Result retention | Previews and unlocked results for a defined period (e.g. 30 days free, longer for purchasers), shown per item. Hard delete button available. |
| Account deletion | Delete profile, jobs, files and consents. Keep anonymised ledger and payment rows required by tax law (retention period: counsel). |
| Data export | Downloadable archive of the user's own results and account data. |
| Third-party disclosure | A subprocessor list: Supabase, Replicate, Razorpay (or other provider), hosting, email, analytics, CMP. State regions. |
| International transfers | Choose Supabase region near the largest user base; check each vendor's transfer mechanism (SCCs, DPF) [A, counsel]. |
| Analytics | Measure without personal data: no file names, EXIF, hashes or free-text. Prefer cookieless first-party analytics for product funnels; load GA4 only after consent (§17). |
| Marketing email | Separate, unticked opt-in; record text version, time and source; unsubscribe in every email; consider double opt-in for EU/UK [A]. |
| Cookies | CMP before any non-essential script. Certified CMP if ads ever run (§11). |
| Logs | Do not log signed URLs, image bytes or webhook bodies in plain text. |

### 13.5 Items for qualified review

1. Whether Phixl is a controller with an EU/UK representative duty.
2. Biometric-law exposure for face restoration (US states, Illinois in particular).
3. VAT/OSS/GST position and the choice between direct gateway and merchant of record.
4. Withdrawal-right wording and checkbox for credit purchases in the UK/EU.
5. CodeFormer and other model licences for a commercial product.
6. DPDP notice, consent and children's-data duties before May 2027.
7. Terms for uploaders, AI output ownership, and takedown handling.

---

## 14. Future Product Architecture

### 14.1 Principles

1. **Modular monolith.** One Next.js 16 application, one Supabase project, clear internal modules (`credits`, `jobs`, `payments`, `privacy`, `lab`). No microservices. Nothing in the evidence justifies the operating cost.
2. **Cost and money live on the server, in the database.** The browser requests; the database function decides.
3. **Guests can do nothing that costs money.** No server action or API is reachable by an unauthenticated user except content pages, checkout-free reads and auth.
4. **Public pages are static.** Auth state is a client-side concern for those pages.
5. **The AI provider is replaceable.** Models and versions come from a server-side registry (allow-list), not from callers.
6. **Next.js 16 specifics:** the local docs contain a `proxy` convention page (`node_modules/next/dist/docs/01-app/01-getting-started/16-proxy.md`), consistent with the audit's note that `middleware.ts` is deprecated [V]. Plan the rename. Read the relevant local guide before implementing anything, as the project's `AGENTS.md` instructs.

### 14.2 Diagram 1 — Overall system architecture

```mermaid
flowchart LR
  subgraph Browser["Visitor browser"]
    MK["Marketing pages<br/>static HTML"]
    LAB["Photo Lab island<br/>Web Worker + Canvas"]
    APP["Dashboard and Restore UI"]
    IDB[("IndexedDB stash<br/>with TTL")]
    CMPUI["Consent banner<br/>CMP"]
  end

  subgraph Edge["CDN and edge"]
    CDN["CDN cache"]
    PRX["proxy.ts<br/>session refresh, coarse rate limit"]
  end

  subgraph Next["Next.js 16 modular monolith"]
    PUB["Public routes<br/>static or ISR"]
    API["Route handlers<br/>jobs, checkout, account"]
    HOOK["Webhook handlers<br/>Replicate, payment provider"]
    CRON["Cron handlers<br/>sweeper, retention purge"]
    MOD["Domain modules<br/>credits, jobs, payments, privacy"]
  end

  subgraph SB["Supabase"]
    AUTH["Auth"]
    PG[("Postgres + RLS<br/>functions for credits")]
    ST[("Private Storage")]
  end

  REP["Replicate<br/>allow-listed models"]
  PAY["Payment provider"]
  TURN["Turnstile"]
  PA["Cookieless analytics"]
  GA["GA4 after consent"]

  MK --> CDN --> PUB
  LAB -.->|"no network calls"| LAB
  LAB --> IDB
  APP --> PRX --> API
  API --> MOD --> PG
  MOD --> ST
  API --> TURN
  API --> AUTH
  MOD --> REP
  REP -->|"signed webhook"| HOOK
  PAY -->|"signed webhook"| HOOK
  HOOK --> MOD
  CRON --> MOD
  APP --> PAY
  MK --> PA
  CMPUI --> GA
```

### 14.3 Layers

#### Layer 1 — Public marketing website

| Aspect | Detail |
|---|---|
| Responsibilities | Home, product introduction, before/after examples, features, pricing, trust and privacy, SEO landing pages, guides. |
| Dependencies | CDN, static content, analytics (cookieless), consent banner. |
| Reuse | Existing UI primitives (`GlassCard`, `Section`, `Button`), `ImageReveal`, `FAQ`, `Plans` structure, legal pages [V]. |
| New | Real pricing page; examples gallery; content pages with MDX or a CMS; JSON-LD; consent banner; 404 and error pages. |
| Database | None for rendering. Prices read from the `credit_packages` config at build or via cached fetch. |
| API | None. Pricing JSON endpoint optional. |
| Security | CSP and security headers (absent today [V]); no secrets in client; no state-changing GETs. |
| Cost | CDN bytes only. |
| Scaling | Static output scales with the CDN. Remove the per-request `getUser()` from `app/layout.tsx` so pages can be cached [V]. Show login state with a small client component. |

#### Layer 2 — Free Photo Lab

| Aspect | Detail |
|---|---|
| Responsibilities | Local image editing, preview, before/after, download, optional sign-up prompt. |
| Dependencies | Canvas/WebGL/WASM, Web Worker, `react-compare-slider` [V], Pica (optional), IndexedDB for the hand-off. |
| Reuse | Compare slider, dropzone patterns [V]. |
| New | Lab shell, edit pipeline (worker), tool panels, download encoder, hand-off stash, analytics events. |
| Database | None. |
| API | None. The Lab must make no network request carrying image data. Add an automated test that fails if it does. |
| Security | No uploads. Validate file type and decoded dimensions; reject decompression bombs by checking dimensions before drawing. |
| Cost | Bandwidth for the Lab bundle only. |
| Scaling | Client CPU. Keep the working buffer bounded (§6.3). Lazy-load heavy libraries. |

#### Layer 3 — Authentication and identity

| Aspect | Detail |
|---|---|
| Responsibilities | Sign-up, login, Google OAuth, email verification, password reset, session, guest-to-user hand-off, account ownership. |
| Dependencies | Supabase Auth, Turnstile, CMP for marketing consent. |
| Reuse | Existing login/register actions and forms [V]. Add validation of the OAuth `next` parameter (audit SEC-10). |
| New | Verified-email gate, password reset pages, stash resume after callback, `proxy.ts`, deletion and export entry points. |
| Database | `profiles`, `consents`. |
| API | `/auth/callback`, `/api/account/export`, `/api/account/delete`. |
| Security | Rate limits on auth endpoints; generic error messages; no email enumeration; session cookies via `@supabase/ssr` [V]. |
| Cost | Supabase Pro includes 100,000 MAU, then $0.00325 per MAU [S]. |
| Scaling | Auth scales with Supabase. Watch email-sending limits on the default SMTP [U]; use custom SMTP. |

#### Layer 4 — User dashboard

| Aspect | Detail |
|---|---|
| Responsibilities | Image history, saved results, credit balance, orders, job status, settings, deletion. |
| Dependencies | Layers 3, 5, 6; Supabase Realtime or polling for job status. |
| Reuse | Gallery card, profile page, invoice component (replace client PDF with a server receipt) [V]. |
| New | Job list with stages, library with retention dates, ledger history, settings page. |
| Database | `restoration_jobs`, `assets`, `credit_ledger` (read), `payments` (read). |
| API | Reads through RLS-protected queries; mutations via route handlers. |
| Security | RLS on every table; signed URLs only; delete is a hard delete. |
| Cost | Database reads; signed URL egress. |
| Scaling | Index `(user_id, created_at desc)`. Paginate. |

#### Layer 5 — AI restoration services

| Aspect | Detail |
|---|---|
| Responsibilities | Plan the pipeline, create the job, call Replicate, chain stages via webhooks, finalise outputs, preview watermarking, failure handling, retries, refunds. |
| Dependencies | Replicate, Supabase Storage, `sharp` (server-side image work) [V], the credits module. |
| Reuse | Model IDs and inputs from `RestoreButton.tsx` (move server-side), `sharp` watermark composition, `public/watermark.svg` [V]. |
| New | Pipeline planner, model registry, job state machine, Replicate webhook handler, sweeper, preview generator, cost recorder. |
| Database | `restoration_jobs`, `job_stages`, `assets`, `system_limits`. |
| API | `POST /api/jobs`, `GET /api/jobs/:id`, `POST /api/jobs/:id/unlock`, `POST /api/webhooks/replicate`, cron `POST /api/cron/sweep`. |
| Security | Allow-listed models; server-built inputs; signed read URLs for the provider; webhook signature verification per Replicate docs [A, verify]; SSRF-safe fetch with host allow-list and size cap; no client-supplied URLs. |
| Cost | About $0.02 per default job [E, S]; verify with real data. Cap input and output sizes. |
| Scaling | Per-user and global concurrency caps; Postgres as the queue; webhooks avoid polling. Outputs must be downloaded promptly because API outputs are deleted after an hour [S]. |

#### Layer 6 — Payments and monetisation

| Aspect | Detail |
|---|---|
| Responsibilities | Package catalogue, order creation, webhook processing, credit grants, refunds, receipts, purchase history. |
| Dependencies | Razorpay (existing) or a merchant of record (decision in §20.4), credits module. |
| Reuse | Razorpay SDK and signature check [V]. |
| New | `credit_packages`, `payments`, webhook event dedupe, receipt generator, reversal path. |
| Database | `payments`, `credit_ledger`, `credit_packages`. |
| API | `POST /api/checkout`, `POST /api/webhooks/payments`. |
| Security | Verify signature on the **raw** body; derive credits from the stored order and package, not from `notes`; one handler path for one event; idempotent writes; return 200 for duplicates (audit PAY-07 to PAY-10). |
| Cost | Provider fees (§10.3). |
| Scaling | Webhook handlers are short and idempotent. |

#### Layer 7 — Advertising and growth

| Aspect | Detail |
|---|---|
| Responsibilities | Consent, analytics, conversion events, SEO, email with consent, referral (later), AdSense (later, guides only). |
| Dependencies | CMP, analytics, ESP. |
| Reuse | GA component [V]; replace with consent-aware loading. |
| New | CMP; event taxonomy (§17); sitemap and JSON-LD generators; email consent records. |
| Database | `consents`; optional `referrals` later. |
| API | `/api/consent`, unsubscribe endpoint. |
| Security | No PII in events; consent gates; ads isolated to guide templates. |
| Cost | CMP and ESP fees [U]. |
| Scaling | Third-party scripts are the main risk to Core Web Vitals. Load after interaction. |

#### Layer 8 — Security and operations

| Aspect | Detail |
|---|---|
| Responsibilities | AuthN/Z enforcement, rate limits, file validation, secure storage, retention, cost monitoring, error monitoring, abuse prevention, incident response. |
| Dependencies | Rate-limit store (e.g. Redis-compatible), error tracker, log drain, cron. |
| Reuse | `.gitignore` rules for env files [V]. |
| New | Delete `public/gautma.txt` and `public/blobalcss.txt`, rotate every credential in them, purge git history, and check whether the repository is public (audit SEC-01, SEC-15). Add headers, rate limits, kill switch, alerts, backups, RLS tests. |
| Database | `system_limits`, audit rows for admin actions. |
| API | Cron handlers protected by a secret; admin views protected by role. |
| Security | Least-privilege service-role usage in server-only modules; remove unused `SUPABASE_SECRET_KEY` and `DB_PASSWORD` env vars if unused [V per audit]. |
| Cost | Monitoring tools [U]. |
| Scaling | Alert thresholds scale with traffic. |

### 14.4 Diagram 2 — Public visitor journey

```mermaid
flowchart TD
  A["Search result<br/>or direct visit"] --> B["Landing page<br/>real before/after + drop zone"]
  B -->|"drop a photo"| C["Photo Lab<br/>edit locally"]
  B -->|"read more"| G["Examples and pricing"]
  C --> D["Preview and compare"]
  D --> E["Download free<br/>no account"]
  D --> F{"Needs damage repair,<br/>faces or colour?"}
  E --> F
  F -->|"no"| X["Leave satisfied<br/>maybe return or share"]
  F -->|"yes"| H["Create free account"]
  G --> H
  H --> I["Verified email +<br/>two AI previews"]
  I --> J["AI preview of their photo<br/>watermarked, reduced size"]
  J --> K{"Unlock clean<br/>full-size file?"}
  K -->|"yes"| L["Checkout in local currency"]
  K -->|"not now"| M["Saved in library<br/>optional consented reminder"]
  L --> N["Unlocked result<br/>receipt, history"]
  N --> O["Family pack or referral offer"]
```

### 14.5 Diagram 3 — Guest Photo Lab flow

```mermaid
sequenceDiagram
  actor V as Visitor
  participant B as Browser page
  participant W as Web Worker
  participant S as IndexedDB stash
  participant A as Analytics

  V->>B: Drop or choose photo
  B->>B: Validate type and dimensions
  B->>W: Send ImageBitmap
  Note over B,W: No network request carries image data
  V->>B: Adjust tone, levels, crop
  B->>W: Apply recipe
  W-->>B: Preview bitmap
  B->>A: lab_tool_used (tool name only)
  V->>B: Download
  B->>W: Encode JPEG, PNG or WebP
  W-->>B: Blob
  B-->>V: File saved
  B->>A: lab_download (format only)
  B->>V: Offer AI restoration and account
  opt Visitor accepts
    B->>S: Store original, recipe, SHA-256, TTL
  end
```

### 14.6 Diagram 4 — Registration and conversion flow

```mermaid
sequenceDiagram
  actor V as Visitor
  participant B as Browser
  participant S as IndexedDB stash
  participant X as Next.js server
  participant DB as Supabase Postgres
  participant ST as Private Storage

  V->>B: Click Create account
  B->>S: Save stash and get stash id
  B->>X: Sign in with Google or email
  X->>X: Turnstile check, rate limit
  X-->>B: Redirect to callback
  B->>X: Callback with code
  X->>DB: Create session and profile
  X->>DB: Verified email gate
  alt Email verified
    X->>DB: Grant two previews via function, daily cap check
  else Not verified
    X-->>B: Ask to verify before previews
  end
  B->>S: Read stash by id
  B->>X: Request upload slot with SHA-256
  X->>DB: Create asset row, unique on user and hash
  X-->>B: Signed upload URL
  B->>ST: Upload original
  B->>X: Start job with idempotency key
  X-->>B: Job accepted
  B->>S: Delete stash
```

### 14.7 Diagram 5 — AI restoration pipeline

```mermaid
flowchart TD
  A["POST /api/jobs<br/>auth, Turnstile first time,<br/>idempotency key"] --> B["Validate asset<br/>type, bytes, pixels, owner"]
  B --> C["Plan pipeline<br/>from analysis and options"]
  C --> D["start_job function<br/>lock profile, check balance,<br/>caps, kill switch, debit,<br/>insert job"]
  D -->|"rejected"| R["Return error<br/>no cost incurred"]
  D -->|"accepted"| E["Create signed read URL<br/>short expiry"]
  E --> F["Replicate stage N<br/>model from registry"]
  F -->|"signed webhook"| G{"Stage result"}
  G -->|"failed or canceled"| H["Mark job failed<br/>write one refund entry"]
  G -->|"succeeded, more stages"| I["Persist stage output now<br/>output expires after about an hour"]
  I --> F
  G -->|"succeeded, last stage"| J["Download output<br/>host allow-list and size cap"]
  J --> K["sharp: normalise,<br/>make preview and watermark"]
  K --> L["Store clean and preview<br/>private bucket"]
  L --> M["Job preview_ready<br/>notify, email if opted in"]
  M --> N["Unlock function<br/>one credit, idempotent"]
  N --> O["Short-lived signed URL<br/>for clean file"]
  P["Sweeper cron<br/>stuck jobs"] --> H
```

### 14.8 Diagram 6 — Payment and credit lifecycle

```mermaid
sequenceDiagram
  actor U as User
  participant B as Browser
  participant X as Next.js server
  participant P as Payment provider
  participant DB as Postgres functions

  U->>B: Choose package
  B->>X: POST checkout with package id
  X->>DB: Read package price and currency
  X->>P: Create order from stored package
  X->>DB: Insert payment row status created
  X-->>B: Order id
  B->>P: Pay in provider checkout
  P-->>B: Client success callback, display only
  P->>X: Signed webhook, raw body
  X->>X: Verify signature and event id
  X->>DB: grant_purchase function
  Note over DB: One transaction. Unique provider payment id.<br/>Insert ledger credit. Duplicate returns 200, no grant.
  X-->>P: 200
  B->>X: Poll balance
  X-->>B: New balance from ledger
  Note over DB: Later: job debit, job refund,<br/>unlock debit, payment reversal.<br/>Each ledger row has a unique source key.
```

### 14.9 Diagram 7 — Advertising and analytics architecture

```mermaid
flowchart LR
  subgraph Pages["Page classes"]
    P1["Lab, results,<br/>dashboard, checkout<br/>no ads, no ad scripts"]
    P2["Marketing pages<br/>cookieless analytics only"]
    P3["Guide articles<br/>ads allowed later"]
  end

  subgraph Consent["Consent layer"]
    CMP["Certified CMP<br/>loads only on P3 and<br/>where GA4 is enabled"]
    STATE["Consent state"]
  end

  subgraph Measure["Measurement"]
    FPA["First-party event endpoint<br/>or cookieless tool<br/>no PII"]
    GA["GA4<br/>after analytics consent"]
    BIZ["Business facts from Postgres<br/>jobs, payments, ledger"]
  end

  subgraph Ads["Advertising"]
    ADS["AdSense<br/>after eligibility and CMP"]
  end

  P1 --> FPA
  P2 --> FPA
  P3 --> CMP --> STATE
  STATE -->|"analytics yes"| GA
  STATE -->|"ads yes"| ADS
  FPA --> DASH["Funnel dashboard"]
  GA --> DASH
  BIZ --> DASH
```

### 14.10 How the layers communicate

- **Browser → server:** HTTPS route handlers or server actions. Every one starts with authentication, authorisation, input validation, rate limiting and an idempotency key where it creates a resource.
- **Server → database:** Credit-affecting and payment-affecting writes go through database functions only. Clients cannot write those tables.
- **Server → Replicate → server:** Asynchronous. The server creates a prediction with a webhook URL; Replicate calls back; the handler moves the state machine.
- **Provider → server (payments):** Signed webhooks, verified on raw bytes, deduplicated.
- **Analytics:** Page-level events through a first-party endpoint or cookieless tool. GA4 and ads load only after consent.

---

## 15. Database and API Architecture

No executable migrations are given here. This is the data model to approve before implementation.

### 15.1 Entity evaluation

| Entity | Verdict | Purpose and notes |
|---|---|---|
| `profiles` | **Essential** | One row per user. Display name, country (coarse), flags (restricted), cached credit balance maintained only by database functions. |
| `credit_ledger` | **Essential** | Append-only. Every credit and preview movement with a reason and source. Source of truth. |
| `credit_packages` | **Essential (small)** | Package ID, credits, prices per currency, active flag, version. Orders snapshot it. |
| `payments` | **Essential** | One row per provider order and payment. Replaces the current `transactions` table, which stores no payment ID [V]. |
| `payment_events` | **Essential (small)** | Provider event IDs for dedupe and audit. Could be a column set on `payments` if only one event type is handled. |
| `restoration_jobs` | **Essential** | The job state machine and cost record. |
| `job_stages` | **Essential** | One row per model call: model, version, prediction ID (unique), status, predicted seconds. Enables real cost per job and webhook dedupe. |
| `assets` | **Essential** | Files: original, preview, result. Hash, bytes, dimensions, path, expiry. Unique on `(user_id, sha256, kind)`. |
| `consents` | **Essential** | Append-only consent records (marketing email, terms version, withdrawal acknowledgement). Required for UK/EU. |
| `system_limits` | **Essential (small)** | Kill switch, daily AI budget, intro-grant cap, concurrency caps; a daily usage counter. |
| `restorations` (existing) | **Replace** | Fold into `restoration_jobs` plus `assets`. A library view shows unlocked jobs. |
| `transactions` (existing) | **Replace** | Fold into `payments`. |
| `user_preferences` | Optional / defer | Add only when a setting exists. |
| `referrals` | Optional / later | After ledger and abuse controls exist. |
| `deletion_requests` | Optional | Useful audit trail for compliance. |
| `guest_sessions` | **Unnecessary at launch** | Guests have no server presence. Revisit only for a capped guest-AI experiment. |
| Analytics events table | **Unnecessary** | Use an analytics tool. Business facts already live in jobs, payments and the ledger. |

### 15.2 Relationships and ownership

```
auth.users 1─1 profiles
profiles   1─* credit_ledger
profiles   1─* assets
profiles   1─* restoration_jobs
restoration_jobs 1─* job_stages
restoration_jobs *─1 assets (input), *─1 assets (preview), *─1 assets (output)
profiles   1─* payments          payments *─1 credit_packages
payments   1─* credit_ledger     (grant and reversal rows reference payment id)
restoration_jobs 1─* credit_ledger (debit, refund, unlock rows reference job id)
profiles   1─* consents
```

Ownership rule: every user-owned row carries `user_id`. The server derives it from the session. It never accepts a client-supplied user ID (closes audit SEC-04).

### 15.3 Constraints that enforce correctness

| Rule | Mechanism |
|---|---|
| One payment credits once | Unique `provider_payment_id`; unique `(source_type, source_id, reason)` on the ledger. |
| One refund per job | Unique `(source_type='job', source_id, reason='refund')`. |
| One debit per job | Unique `(source_type='job', source_id, reason='debit')`. |
| One unlock per job | Unique on unlock ledger row plus `unlocked_at` set in the same transaction. |
| Idempotent job creation | Unique `(user_id, idempotency_key)` on jobs. |
| No duplicate uploads | Unique `(user_id, sha256, kind)` on assets. |
| Prediction callback dedupe | Unique `replicate_prediction_id` on `job_stages`; the handler ignores a stage already in a terminal state. |
| Non-negative balance | Check constraint on cached balance, or a guard inside the debit function. |

### 15.4 Atomic operations (database functions)

| Function | Does, in one transaction |
|---|---|
| `start_job` | Lock the profile row; check email verified, balance or preview allowance, concurrency limit, per-user daily cap, global daily budget and kill switch; insert ledger debit; insert job. Fails with no side effects. |
| `settle_job_failure` | If the job has a debit and no refund, insert refund and set job status. Idempotent. |
| `unlock_job` | If preview ready and not unlocked: debit one credit, set `unlocked_at`, return OK. Idempotent. |
| `grant_purchase` | Insert payment event; if new, insert ledger credit and mark payment captured. |
| `reverse_payment` | Insert reversal ledger rows for refunds and chargebacks. |
| `grant_intro` | Insert intro preview allowance once per verified user, subject to the global daily cap. |
| `reconcile_balances` (scheduled) | Recompute balances from the ledger and alert on drift. |

Balances are computed from the ledger. If a cached column is kept for speed, only these functions may change it, and clients must have no write privilege on it.

### 15.5 Job status lifecycle

```mermaid
stateDiagram-v2
  [*] --> created
  created --> queued: start_job accepted
  created --> failed: validation error
  queued --> running: first stage started
  running --> running: next stage
  running --> preview_ready: last stage ok
  running --> failed: stage failed or timeout
  running --> canceled: user cancel
  preview_ready --> unlocked: unlock_job
  preview_ready --> expired: retention elapsed
  unlocked --> expired: retention elapsed
  failed --> [*]
  canceled --> [*]
  expired --> [*]
```

Failed and canceled jobs trigger `settle_job_failure`. The sweeper handles jobs that stay `running` beyond a timeout, cancels the prediction at the provider to stop billing, and refunds.

### 15.6 Retention

| Data | Default retention | Mechanism |
|---|---|---|
| Original uploads | 24 h after the job ends [A] | Scheduled purge deletes the object and marks the row deleted |
| Previews | Matches the result window | Same |
| Results (unlocked) | Defined, shown per item; user can delete anytime | Same |
| Ledger and payments | Financial retention period (counsel) | Retained after account deletion, anonymised where law allows |
| Logs | Short; no image data or signed URLs | Log configuration |

### 15.7 RLS strategy

| Object | Policy |
|---|---|
| `profiles` | Select own. Client update limited to harmless columns through column privileges. **No client write to balance, flags or plan fields.** |
| `credit_ledger` | Select own. No client insert, update or delete. |
| `restoration_jobs`, `job_stages`, `assets` | Select own. Inserts and updates only through server functions. |
| `payments`, `credit_packages` | Select own payments; packages readable by all. Writes only server-side. |
| `consents` | Select and append own through a function. |
| Storage buckets | **Private.** Path prefix equals the user ID. Uploads only through server-issued signed upload URLs. No public listing. Downloads only through signed URLs. |
| Service role | Server-only modules; never imported by client code. Keep it out of module scope in shared files (audit SEC-12). |

**Test requirement:** automated tests that run as an ordinary user token and attempt to read others' rows, write credits, write storage outside the prefix, and call each function with another user's IDs. The audit's highest-risk unknown (RLS on `profiles`) must be resolved first.

### 15.8 API and server-action boundaries

All handlers are publicly reachable HTTP endpoints, including server actions. Treat each as untrusted input.

| Endpoint | Auth | Purpose | Cost and abuse controls |
|---|---|---|---|
| `POST /api/uploads` | User | Return a signed upload URL for a validated asset slot | File size, type, per-user daily bytes, hash uniqueness |
| `POST /api/jobs` | User, verified email | Plan and start a job | Turnstile on first job; idempotency key; `start_job` function; allow-listed models; global kill switch |
| `GET /api/jobs/:id` | User, owner | Status, or Realtime subscription via RLS | Cheap read |
| `POST /api/jobs/:id/cancel` | User, owner | Cancel in flight | Cancels provider prediction |
| `POST /api/jobs/:id/unlock` | User, owner | Debit and return signed URL | Idempotent |
| `GET /api/assets/:id/url` | User, owner | Fresh signed URL | Short expiry |
| `POST /api/checkout` | User | Create an order from a package ID | Rate limit; price from server |
| `POST /api/webhooks/payments` | Signature | Grant credits | Raw-body signature, event dedupe, `grant_purchase` |
| `POST /api/webhooks/replicate` | Signature | Advance the job | Signature verification, prediction dedupe |
| `POST /api/cron/sweep`, `/api/cron/purge` | Secret | Fail stuck jobs; delete expired files | Secret in header; not publicly callable |
| `POST /api/account/export`, `/delete` | User | Privacy rights | Re-authentication for deletion |
| `POST /api/consent` | Anonymous or user | Record consent choices | Rate limit |

**No client call may create cost.** A function that talks to Replicate is callable only from the job handlers above, only after `start_job` succeeded.

### 15.9 Abuse prevention for expensive actions

- Model and version come from a server registry, never from the request.
- Inputs to Replicate are built on the server from validated assets.
- One in-flight job per user at launch, two later.
- Intro previews: verified email, Turnstile, per-IP and per-email-domain velocity checks, global daily cap.
- Replicate account **spend limit** set below the monthly budget.
- A kill switch in `system_limits` that stops new jobs without a deploy.
- Daily cost alert at a fraction of the cap.

---

## 16. Performance and Cost Optimization

### 16.1 What moves to the visitor's device

| Process | Where | Why |
|---|---|---|
| Image decode, tone, levels, crop, resize, compress, convert, compare, local download | **Browser** (Worker) | Zero server cost; privacy by design |
| Pre-upload downscale and orientation fix | **Browser** | Lower egress and GPU cost |
| Greyscale/colour detection, size checks | **Browser** | Free; informs the plan |
| Content hash for dedupe | **Browser** | Cheap and idempotent |
| AI restoration | **Server** (Replicate) | Needs GPUs; cost control |
| Payments, credits, ledger | **Server** | Money integrity |
| Preview watermarking | **Server** | Must not be client-controllable |
| Retention purge, moderation hooks | **Server** | Policy enforcement |

### 16.2 Cost-control framework

All inputs below are labelled assumptions; replace with dashboard data.

| Metric | Formula | Data source |
|---|---|---|
| Cost per free visitor | `(page bytes + Lab bundle bytes) × CDN $/GB + function invocations × rate + analytics fees` | Host and CDN billing [U] |
| Cost per registered user | `Auth MAU share + email + intro previews × C + storage for retained assets` | Supabase billing; Replicate |
| Cost per AI job `C` | `Σ stages (predict seconds × $/s of the GPU)` + webhook function time + storage + egress | Replicate usage; `job_stages` table |
| Cost per paying customer | `(cost of all jobs and signups in the period) ÷ number of paying customers` | Join of jobs, ledger and payments |
| Storage cost per retained image | `asset size (GB) × $/GB-month × months retained` | Supabase: $0.0213 per GB-month beyond the Pro allowance [S] |
| Egress cost per download | `asset size (GB) × $/GB` | Supabase: $0.09 per GB beyond allowance [S] |
| Gross margin | `(net revenue − AI cost − storage − fees) ÷ net revenue` | Payments and cost tables |

Reference prices [S]: Replicate T4 $0.000225/s, L40S $0.000975/s, A100 (80 GB) $0.0014/s. Supabase Pro from $25/month, 100 GB file storage, 250 GB egress, 100,000 MAU. The free plan has 1 GB storage and pauses after a week of inactivity, so it does not suit production [S]. The current plan is unknown [U].

Storage examples [E, method only]: a 1.5 MB result retained for a month at $0.0213/GB-month costs about $0.00003. A very large 80 MB PNG costs about $0.0017 per month. Storage is cheap. The reasons to limit retention are **privacy** and the cost of oversized PNGs and egress, not the per-image price.

### 16.3 Illustrative volume table — **hypothetical inputs, method only [E]**

Inputs: signup rate 2% of visitors; 1.5 preview jobs per signup; 10% of signups pay; each payer adds 3 paid jobs; `C = $0.05` (conservative); net revenue per payer $6.

| Monthly visitors | Signups | Preview jobs | Paid jobs | AI cost | Payers | Net revenue | Revenue minus AI cost |
|---|---|---|---|---|---|---|---|
| 20,000 | 400 | 600 | 120 | $36 | 40 | $240 | $204 |
| 100,000 | 2,000 | 3,000 | 600 | $180 | 200 | $1,200 | $1,020 |
| 500,000 | 10,000 | 15,000 | 3,000 | $900 | 1,000 | $6,000 | $5,100 |

Excludes fixed infrastructure, email, support, tax and any payment-route fixed fee. It shows only that, at published model prices, AI spend scales gently, so growth risk lies in abuse and in conversion, not in unit cost.

### 16.4 Job processing choices

| Option | Verdict |
|---|---|
| Browser orchestration (today) | Reject. Lost jobs, lost credits, abusable (audit TD-02). |
| Server actions that poll | Poor. Long-running, tab-bound. |
| **Postgres state + Replicate webhooks + sweeper cron** | **Recommended.** No new infrastructure. Replicate supports webhooks and cancels [S]. |
| Dedicated queue (Inngest, QStash, SQS) | Later if concurrency or retries outgrow Postgres. |
| Self-hosted GPU | Not justified at this scale. |

### 16.5 Serverless and hosting

Hosting is unknown. The audit notes `output: "standalone"` with a README that mentions Vercel [V]. Design handlers to be short (download, normalise, store) and to stay within typical function limits. Check the real timeout and memory for the output-processing handler [U]. Cap output size so `sharp` stays within memory.

### 16.6 Image pipeline savings

- Client downscale before upload to the input cap.
- Standard output as JPEG or WebP at about 2K; print-ready only on demand.
- Stop forcing PNG at `quality: 100` [V]. The `quality` option does not matter for lossless PNG.
- Cap total upscale; remove stacked 2× then 4× unless justified by evaluation.
- Remove the fixed 3-second sleeps [V]; webhooks make them unnecessary.

### 16.7 Third-party script budget

Defer GA4 until consent. Load the CMP only on pages that need it. Self-host fonts (already via `next/font` [V]). Load Razorpay's checkout script on click (already so [V]). Measure Core Web Vitals after each addition.

---

## 17. Analytics and KPI Framework

### 17.1 Principles

1. **Measure the funnel, not the person.** Events describe actions, not identities.
2. **No PII in events.** No file names, EXIF, image hashes, free text, emails, or full IP addresses. Use coarse country from the request, and a random per-session identifier that is not a persistent cross-site ID.
3. **Authoritative money and job facts come from the server and database** (payments, ledger, jobs), not from client events that ad blockers can drop.
4. **Tiered consent.** Cookieless first-party analytics for the funnel; GA4 only after consent. The UK now has a narrow exception for statistical cookies [S]; whether a specific tool fits it needs counsel, and EU member states differ [A].

### 17.2 Event taxonomy

| Event | Side | Properties (non-identifying) |
|---|---|---|
| `page_viewed` | Client | page class (home, lab, guide, pricing), country, device class |
| `lab_opened` | Client | entry point (hero, nav, intent page) |
| `lab_image_loaded` | Client | size bucket, file type, was-HEIC flag |
| `lab_tool_used` | Client | tool name |
| `lab_processing_done` | Client | duration bucket |
| `lab_download` | Client | output format |
| `signup_cta_viewed` | Client | placement |
| `signup_started` / `signup_completed` | Client + server | method (google, email) |
| `email_verified` | Server | — |
| `ai_job_started` | Server | option set, input size bucket |
| `ai_job_completed` / `ai_job_failed` | Server | stage count, duration bucket, error class |
| `preview_viewed` | Client | — |
| `unlock_clicked` | Client | — |
| `pricing_viewed` | Client | source |
| `checkout_started` | Server | package, currency |
| `payment_completed` | Server | package, currency, amount |
| `restoration_downloaded` | Server | tier |
| `consent_choice` | Client | analytics yes/no, ads yes/no, marketing yes/no |

### 17.3 KPIs

| KPI | Formula | Notes |
|---|---|---|
| Organic sessions | Search Console clicks and analytics sessions from organic | By country (US, UK, IE, DE …) |
| Lab usage rate | `lab_opened ÷ sessions` | |
| Tool completion rate | `lab_download ÷ lab_image_loaded` | Proxy for delivered value |
| Registration conversion | `signup_completed ÷ lab_download` and `÷ sessions` | Track both |
| Activation | `ai_job_started ÷ signup_completed` | |
| AI-to-paid conversion | `payers ÷ users with a preview_ready job` | The key funnel step |
| Paid conversion per session | `payers ÷ sessions` | Comparable to ad revenue per session (§11.6) |
| Revenue per visitor | `net revenue ÷ visitors` | Net of provider fees and tax |
| Average order value | `net revenue ÷ orders` | |
| AI cost per job | `Σ stage cost ÷ completed jobs`, p50 and p95 | Alert on drift |
| Gross margin | §16.2 | |
| Refund and failure rate | `refunds ÷ jobs` and `failed ÷ jobs` | Quality and reliability |
| Likeness complaints | Support tag count per 100 jobs | The trust KPI |
| Ad RPM, revenue per session | From AdSense reports, guide pages only | Only if ads exist |
| Cost per free visitor | §16.2 | |

### 17.4 Dashboards

1. **Funnel:** sessions → Lab → download → sign-up → verified → job → preview → unlock → paid, by country and device.
2. **Cost:** Replicate spend per day, jobs by status, `C` per job, intro grants, global cap usage.
3. **Money:** orders, fees, refunds, chargebacks, balance drift (from `reconcile_balances`).
4. **Quality:** failure classes, re-run requests, complaints.
5. **SEO:** Search Console by page and country; Core Web Vitals.

### 17.5 Experiments

Traffic will be small. Test one large change at a time and run each long enough to see a large effect.

| Test | Arms |
|---|---|
| Preview model | A: watermarked preview, pay to unlock. B: one free clean standard result, then pay. |
| Hero | Drop zone vs a "Try the free Photo Lab" button |
| Pack cells | Single unlock vs small pack vs family pack |
| Likeness default | Higher-fidelity default vs current |
| Registration prompt | After download vs after preview of Lab edit |

---

## 18. Homepage and UX Strategy

No UI code or final design assets are produced here.

### 18.1 Information architecture and page hierarchy

```
Home
├─ Photo Lab (free)
├─ Restore old photos (AI)  ── Colorize ── Repair damaged ── Fix faded
├─ Examples (by damage type)
├─ Pricing
├─ Guides
├─ Privacy and trust (what happens to your photo)
└─ Account: Log in / Dashboard
```

Footer: About (company identity and contact), Privacy, Terms, Refund policy, Contact, Cookie settings, Do Not Sell/Share link, subprocessor list.

### 18.2 Above the fold

| Element | Recommendation |
|---|---|
| Headline | Keep the existing emotional headline "Bring Your Family History Back to Life" [V]. It is clear and well matched to the audience. |
| Sub-headline | One plain sentence naming the outcomes: repair damage, restore faces, add colour. |
| Primary action | A drop zone: "Choose a photo to try free". Not a login button. |
| Secondary | "See real examples". |
| Hero visual | One genuine, interactive before/after with a permission record. Use the existing slider component [V]. |
| Trust chips | "Free tools never upload your photo", "Pay per photo, no subscription", "Private by default". Only claims that are true on launch day. |
| Navigation | Photo Lab, Examples, Pricing, Guides, Log in. |

### 18.3 Photo Lab: embedded, dedicated, or both?

**Both, differently [R].**
- The **home page** has a light drop zone that picks the file and hands it to `/photo-lab` (an in-memory or IndexedDB hand-off). It does not embed the full editor.
- `/photo-lab` is the full experience and the SEO destination.

Reason: the full editor in the hero would add JavaScript weight to the page that most search visitors see first, which risks Core Web Vitals. The hand-off keeps the promise of "try now" without that cost.

### 18.4 Section order

| # | Section | Purpose |
|---|---|---|
| 1 | Hero (above) | Immediate value |
| 2 | How it works, three steps | Lowers uncertainty |
| 3 | Examples by damage type (6–10 real) | Proof; links to intent pages |
| 4 | Free Photo Lab | What is free and why it is private |
| 5 | AI restoration explained | What the AI does, the likeness control, honest limits (colours are plausible, not recorded) |
| 6 | What happens to your photo | Timeline: stays on device; upload only for AI; deleted after N hours; you can delete anytime |
| 7 | Pricing | Per photo and packs, local currency, tax stated, refund-on-failure |
| 8 | Social proof | **Only genuine.** Until real reviews exist, show real examples and honest numbers, not invented testimonials |
| 9 | FAQ | Likeness, privacy, formats (HEIC), how long, refunds |
| 10 | Footer | Company identity and legal links |

### 18.5 Trust, privacy and social proof

- Show who runs the service. The audit noted no named people or address [V].
- Put the privacy panel next to the upload control, not only in the footer.
- Do not display countdown timers, fake scarcity or fabricated "photos restored" counters.
- Add testimonials only with permission; reviews must be real.

### 18.6 Mobile

- Single column; the drop zone and a camera option sit within thumb reach. Allow capture from the camera for photographing a print, with a glare warning.
- Lab tool panels as bottom sheets; large touch targets; no hover-only controls.
- Test on real iPhones and mid-range Android for memory and canvas limits (§6.3).
- Keep the hero image small. Defer the carousel (it is already lazy [V]).

### 18.7 Accessibility and performance

Keyboard-operable before/after slider; meaningful alt text on each example (the audit found repeated alt text [V]); reduced-motion respect; contrast checks on the dark theme; Core Web Vitals budgets per page class.

---

## 19. AI-Assisted Implementation Strategy

### 19.1 Evaluation of the Opus / Sonnet split

I cannot compare the two models' capabilities from evidence in this exercise, so I treat the split as a **risk heuristic**, not a quality claim. It is reasonable if the following hold.

**The model matters less than four controls:**
1. **A written spec per task** (interfaces, invariants, failure cases, test list) that either model implements.
2. **Adversarial tests as the contract.** For money and credits: concurrent double-spend, webhook replay, forged webhook, refund twice, cross-user access, client trying to set `credits`. These tests are written first.
3. **Independent review.** Whoever writes security-critical code does not alone approve it. Use a second session or model plus a human read of the migrations and RLS.
4. **Single-writer ownership** of every directory.

### 19.2 Assignment by risk

| Work | Risk | Assign to | Reviewer |
|---|---|---|---|
| Schema, RLS, database functions (credits, jobs, payments) | Highest | Opus | Second model + human |
| Webhook handlers (payments, Replicate), signature verification | Highest | Opus | Second model + human |
| Job state machine and sweeper | High | Opus | Sonnet writes tests; human reviews |
| Upload slots, signed URLs, retention purge | High | Opus | Second model |
| Account export and deletion | High (privacy) | Opus | Human with counsel input |
| Pipeline planner and model registry | Medium | Opus (design), Sonnet (implementation) | Opus |
| Photo Lab (all of it) | Medium; client-only | **Sonnet** | Opus reviews architecture only |
| Marketing pages, examples gallery, pricing page UI | Low-Medium | **Sonnet** | Human visual review |
| Homepage redesign | Medium (product decisions) | Opus defines layout rules from §18; Sonnet builds | Human |
| Analytics wiring and consent banner | Medium | Sonnet | Human (privacy) |
| SEO pages, JSON-LD, sitemap | Low | Sonnet | Human |
| Tests, docs, README, cleanup | Low | Sonnet | — |

### 19.3 Ownership and file boundaries

| Area | Owner | Rule |
|---|---|---|
| `supabase/` (migrations, policies, functions) | DB owner (Opus session) | One migration author at a time. Forward-only. Every migration reviewed. |
| `lib/credits`, `lib/jobs`, `lib/payments`, `app/api/**` | Backend owner | No UI agent edits these. |
| `components/lab/**`, `lib/lab/**` | Lab owner (Sonnet) | No network code. Test fails on any request with image data. |
| `components/ui/**` | Frozen after Phase 1 | Changes through one agent only. |
| `app/(marketing)/**` | Marketing owner | Static pages; no auth logic. |
| `app/(app)/**` | App owner | Depends on backend contracts only. |

Freeze **contracts** (TypeScript types and API shapes) at each phase gate. Agents work against contracts, not each other's code.

### 19.4 Dependency map

```mermaid
flowchart TD
  P0["Phase 0<br/>Risk containment"] --> P1["Phase 1<br/>Architecture and schema approval"]
  P1 --> P5a["Phase 5a<br/>Secure core: ledger, jobs,<br/>payments, webhooks"]
  P1 --> P2["Phase 2<br/>Free Photo Lab"]
  P2 --> P3["Phase 3<br/>Homepage"]
  P5a --> P4["Phase 4<br/>Registration, dashboard,<br/>intro previews"]
  P3 --> P4
  P2 --> P4
  P4 --> P5b["Phase 5b<br/>Packs, unlock, batch,<br/>price tests"]
  P5a --> P5b
  P2 --> P6["Phase 6<br/>SEO and international"]
  P3 --> P6
  P6 --> P7["Phase 7<br/>Advertising"]
```

**Re-sequencing note.** Your Phase 4 (authenticated experience) hands out intro credits, and your Phase 5 builds the ledger and secure AI. Phase 4 therefore depends on the secure core. I split Phase 5 into **5a (build before Phase 4)** and **5b (after)**. The Lab (Phase 2) has no backend dependency and runs in parallel with 5a.

### 19.5 Gates

| Gate | Requirement |
|---|---|
| **Design gate** (end of Phase 1) | Schema, RLS matrix, API contracts, event taxonomy, payment route decision, licence decision all approved in writing |
| **Review gate** (per PR in high-risk areas) | Second-model review and human review of migrations and money paths |
| **Testing gate** | Unit tests for functions; concurrency tests (parallel starts, duplicate webhooks); RLS tests as an ordinary user; Lab no-network test; Lighthouse and Core Web Vitals check; mobile smoke tests |
| **Staging gate** | Full flow on a staging project with test keys; Razorpay and Replicate test modes |
| **Release gate** | Feature flags default off; spend cap and kill switch verified; rollback tested |

### 19.6 Migration, deployment and rollback

- **Database:** forward-only migrations, each backward-compatible with the previous app version (add before use; remove last). Back up before each production migration. Avoid destructive changes until the new path has run clean.
- **Credit cutover:** deploy the new tables and functions; backfill the ledger from current `profiles.credits` and `transactions`; run the old and new balances side by side and compare; revoke client write privileges on `profiles` credits; then switch the app.
- **Deployment order:** (1) Phase 0 hotfixes; (2) schema and functions; (3) webhooks (new endpoint, old one disabled only after the new one proves out); (4) job API behind a flag; (5) UI.
- **Rollback:** feature flags per capability; webhook endpoints versioned; kill switch for jobs; ledger is append-only, so rollback means switching the reader, not rewriting history.
- **Do not let agents run production migrations or hold production secrets.**

---

## 20. Complete Business Model

### 20.1 Principles

1. The **free Lab** earns trust, links and first-session engagement.
2. **Paid AI restoration** is the primary revenue.
3. **Advertising and affiliate** are secondary and only on content pages.
4. No subscriptions at launch; bursty usage and the category's weekly-billing complaints [S] argue against them.

### 20.2 Revenue channel comparison

Scores are my judgement [A]. "Time to first dollar" assumes the secure core exists.

| Channel | Revenue potential | Effort | Risk | Fit with audience | Time to first dollar | Priority |
|---|---|---|---|---|---|---|
| 1. Individual AI restoration (unlock) | High | Medium | Medium (quality, licence) | **High** | Fast after 5a | **1** |
| 2. Credit bundles | High | Low once packs exist | Low | High | Fast | **1** |
| 3. Family packages (e.g. 10–30 photos) | Medium-High | Low | Low | **High** (albums) | Fast | **2** |
| 4. Premium high-res / print-ready | Medium | Medium | Medium (cost per large job) | High | Medium | **2** |
| 5. Batch processing | Medium | Medium-High | Medium | High for archivists | Medium | 3 |
| 6. Advertising (guides only) | Low-Medium | Medium | Medium (approval, consent) | Medium | Slow (needs content and traffic) | 5 |
| 7. Affiliate (scanners, photo books, frames, scanning services) | Low-Medium | Low | Low (disclosure required) | High | Medium | 4 |
| 8. Gift credits (restore a photo for a relative) | Medium (seasonal) | Low | Low | High | Medium | 3 |
| 9. Print and photo-book partnership | Medium | Medium | Medium | High | Slow | 4 |
| 10. B2B for funeral homes, studios, small archives | Medium | Medium-High | Medium | Plausible [A] | Slow | Later |
| 11. Subscription | Unproven | Medium | High (billing complaints) | Low | — | Not now |

### 20.3 Recommended model

1. **Free:** Lab, unlimited, private, no account.
2. **Registered:** two AI previews, saved library for the retention window.
3. **Paid:** unlock per photo; packs; print-ready tier; family pack.
4. **Later:** gift credits, batch, affiliate in guides, then ads on guides.

### 20.4 Payment route decision

| Option | Pros | Cons |
|---|---|---|
| **A. Razorpay direct** (current) | Lowest fees (published all-in range roughly 4–6% for international cards [S]); settlement options include INR or an EEFC account [S] | Phixl is the seller: VAT/GST and consumer-law duties sit with it; FIRC documentation [S]; account must have international payments enabled [U] |
| **B. Merchant of record** (Paddle, Lemon Squeezy, Polar and similar) | Tax and compliance handled; one legal seller | About 5% + $0.50 per order [S]; hurts small packs; you still hold chargeback and product risk in practice [A]; vendor landscape changes (one source says Lemon Squeezy is being folded into Stripe's MoR product [S, single source]) |
| **C. Hybrid** | Direct for domestic or large orders; MoR for EU/UK consumers | More integration work |

**Recommendation [R]:** do not choose by fee alone. Take this memo to an Indian chartered accountant and a UK/EU VAT adviser **before Phase 5b**. If compliance cost outweighs the fee saving for the first year, choose B and raise the minimum pack price to match `P_min` in §10.3.

### 20.5 Business-model summary

| Layer | Customer gets | Phixl earns | Cost |
|---|---|---|---|
| Free Lab | Edits, resize, convert, compare, download | Trust, links, leads | CDN bytes |
| Registered | Two AI previews, library | Qualified intent | About two cents per preview [E] |
| Paid | Clean file, print size, batch, family pack | Per-photo revenue | AI cost, fees, tax |
| Content | Guides | Organic traffic; later ads and affiliates | Writing time |

---

## 21. Prioritized Implementation Roadmap

Effort figures are for **one experienced developer** and are my rough estimates [A]. They exclude content creation, legal fees and owner tasks.

### Phase 0 — Risk containment

| Item | Detail |
|---|---|
| Objectives | Stop unbounded spend and credit minting; remove exposed secrets; make public claims true; resolve the model-licence question. |
| Deliverables | Delete `public/gautma.txt` and `public/blobalcss.txt`; **rotate** anything they reference; purge history; confirm repo visibility. Require auth and server-side credit check before any Replicate call; allow-list models; remove `refundCredit`; derive `userId` and plan server-side in `finalizeRestoration` and restrict fetch hosts; atomic credit decrement; payment webhook dedupe and one event type; validate OAuth `next`; Replicate spend cap and alerts; fix privacy copy; resolve CodeFormer licensing; check RLS on `profiles`; fix sitemap host and dead URLs. |
| Dependencies | Owner access to Replicate, Razorpay, Supabase, the hosting console and the git remote. |
| Business impact | Removes catastrophic cost and legal exposure. No revenue effect. |
| Complexity | Low to Medium |
| Effort | 1 to 2 weeks (credential rotation is an owner task) |
| Cost | None; saves money |
| Acceptance | A test user cannot start a job without credit, cannot mint credits, cannot bypass the watermark, cannot fetch arbitrary URLs; a replayed webhook credits once; secrets rotated; claims audited; licence decision recorded. |
| Risks | The audit's "can unauthenticated clients call the actions?" is unconfirmed [U]; test on staging first. A hotfix touching credit logic may conflict with the later rebuild, so keep it minimal. |

### Phase 1 — Architecture finalisation

| Item | Detail |
|---|---|
| Objectives | Lock the design before building. |
| Deliverables | Approved schema and RLS matrix (§15); API contracts; job state machine; event taxonomy (§17); payment-route decision memo (§20.4); hosting facts (timeouts, region); Replicate cost baseline (`C`); Search Console/GA export (§12.7); retention policy; Keyword Planner and Trends pulls. |
| Dependencies | Phase 0 data access. |
| Business impact | Prevents rework; sizes later phases with evidence. |
| Complexity | Low (documentation) with some analysis |
| Effort | 1 to 1.5 weeks |
| Cost | Legal and accounting consultation fees [U] |
| Acceptance | Design gate (§19.5) signed. |
| Risks | Decisions deferred; unknown hosting limits. |

### Phase 2 — Free Photo Lab (parallel with Phase 5a)

| Item | Detail |
|---|---|
| Objectives | Deliver immediate free value with zero server cost. |
| Deliverables | `/photo-lab` with launch shortlist (§6.6); Worker pipeline; mobile layout; before/after; download; privacy panel; no-network test; analytics events; sign-up prompt that stashes the file. Phase 2b: dust/spot cleanup, HEIC input, denoise. |
| Dependencies | Phase 1 contracts for the hand-off and events. No backend dependency. |
| Business impact | Primary organic hook; first-session value. |
| Complexity | Medium |
| Effort | 3 to 4 weeks (+1 to 2 for 2b) |
| Cost | CDN bytes |
| Acceptance | Works on current iOS Safari and Android Chrome with a 12 MP photo; no request carries image data; Lighthouse performance and CWV budgets met; download correct for JPG/PNG/WebP; reduced-memory fallback tested. |
| Risks | iOS canvas and memory limits [S]; mislabelled "AI"; Lab output quality perceived as weak. |

### Phase 3 — Homepage redesign

| Item | Detail |
|---|---|
| Objectives | Convert visitors into Lab users and sign-ups. |
| Deliverables | New hero with drop zone hand-off; real examples; Lab section; trust and privacy section; pricing preview; FAQ; static rendering; consent banner; JSON-LD basics. |
| Dependencies | Phase 2 Lab. Real example photos with rights. |
| Business impact | Higher entry-to-Lab rate; better SEO foundation. |
| Complexity | Medium |
| Effort | 2 to 3 weeks (+ content and photography) |
| Cost | None to low |
| Acceptance | Home is cacheable (no per-request user lookup); LCP within budget; CTA no longer routes to login; examples carry permissions. |
| Risks | Shipping before the privacy claims are true; fake social proof temptation. |

### Phase 5a — Secure core (before Phase 4)

| Item | Detail |
|---|---|
| Objectives | Server-owned money and jobs. |
| Deliverables | Ledger, packages, payments, jobs, job stages, assets, consents, limits; database functions; Replicate and payment webhooks; sweeper and purge crons; private storage with signed URLs; upload slots; Turnstile; rate limits; kill switch; RLS and concurrency tests; backfill and balance reconciliation. |
| Dependencies | Phase 1 approvals. |
| Business impact | Makes growth safe; enables unlock and refunds. |
| Complexity | High |
| Effort | 3 to 4 weeks |
| Cost | Rate-limit store, SMTP, monitoring [U] |
| Acceptance | All adversarial tests pass; ledger reconciles with legacy balances; no client can write credits; failed jobs refund exactly once; stuck jobs time out and cancel. |
| Risks | Migration mistakes; webhook signature details differ from assumption [A]; hosting time limits. |

### Phase 4 — Authenticated product experience

| Item | Detail |
|---|---|
| Objectives | Turn the Lab visit into a registered user with a visible AI preview. |
| Deliverables | Registration flow with verified email; stash resume; two intro previews; dashboard with jobs and library; password reset; settings with export and delete; email notification when ready. |
| Dependencies | Phases 2, 3, 5a. |
| Business impact | Creates the paid funnel. |
| Complexity | Medium |
| Effort | 2 to 3 weeks |
| Cost | Email sending [U]; intro previews at about two cents each [E] |
| Acceptance | A guest can go from Lab to AI preview in one session; the same photo is never uploaded twice; deletion removes files and rows. |
| Risks | iOS storage eviction of the stash; email verification in another browser loses the stash. |

### Phase 5b — Premium monetisation

| Item | Detail |
|---|---|
| Objectives | Sell the unlock and packs; run price tests. |
| Deliverables | Unlock flow; real pricing page; pack catalogue; local-currency display; receipts; withdrawal-consent step; family pack; print-ready tier; likeness control; selective pipeline; model registry; tests. |
| Dependencies | Phase 4, payment-route decision, licence decision. |
| Business impact | Primary revenue. |
| Complexity | Medium-High |
| Effort | 2 to 3 weeks (+ batch 2 to 3 weeks later) |
| Cost | Payment fees; AI cost per job |
| Acceptance | Sale-to-credit time within seconds; one grant per payment; receipts correct for UK/EU; unlock idempotent. |
| Risks | Tax and consumer-law gaps; chargebacks; quality disputes. |

### Phase 6 — SEO and international growth

| Item | Detail |
|---|---|
| Objectives | Build durable organic traffic in the US, UK and Ireland, and test Germany. |
| Deliverables | Four intent pages; examples; pricing page; guide cluster; JSON-LD; hreflang only where justified; Search Console baseline and monthly review; link outreach; German content test if data supports. |
| Dependencies | Phases 2 and 3; Phase 1 data. |
| Business impact | Lowers cost of acquisition; supports later ads. |
| Complexity | Medium (content-heavy) |
| Effort | 3 to 4 weeks initial, then continuing |
| Cost | Writing and photography time |
| Acceptance | Pages indexed; impressions rising for target intents; no thin or duplicate pages; CWV within budget. |
| Risks | Slow results; scaled-content penalties; crowded results [S]. |

### Phase 7 — Advertising

| Item | Detail |
|---|---|
| Objectives | Test ads on guides only. |
| Deliverables | About and policy pages complete; certified CMP; AdSense application when guides have substance; ads on guide templates only; revenue and conversion monitoring. |
| Dependencies | Phase 6 content and traffic. |
| Business impact | Small, secondary [E]. |
| Complexity | Medium |
| Effort | 1 to 2 weeks |
| Cost | CMP fees [U] |
| Acceptance | Approved; no ad on Lab, results, dashboard or checkout; Core Web Vitals unchanged on product pages; paid conversion not reduced. |
| Risks | Rejection for thin content or "screens without publisher content" [S]; consent friction; user trust. |

---

## 22. Technical Risks and Open Questions

### 22.1 Risk register

| # | Risk | Likelihood / impact | Mitigation |
|---|---|---|---|
| 1 | CodeFormer's non-commercial licence [S] | Likely / High | Contact licensor or replace; Phase 0 |
| 2 | RLS allows client credit edits [U] | Unknown / Critical | Test first; revoke column writes |
| 3 | Unauthenticated action calls [U] | Plausible / Critical | Fix regardless; staging test |
| 4 | UK/EU VAT and consumer-law gaps | Likely if unaddressed / High | Adviser review; payment-route decision |
| 5 | Face likeness complaints | Likely / High (trust) | Fidelity default, slider, review set, re-run policy |
| 6 | iOS canvas and memory limits [S] | Likely / Medium | Working-size cap; real-device tests |
| 7 | Provider outputs expire after about an hour [S] | Certain by design / Medium | Download and persist inside the webhook promptly |
| 8 | Webhook details differ from assumption | Possible / Medium | Read provider docs before building; staging replay tests |
| 9 | Replicate model changes, removals or price changes | Possible / Medium | Pin versions; registry; fallback model |
| 10 | Hosting timeouts for output processing [U] | Possible / Medium | Cap output; small handlers |
| 11 | Abuse of intro previews | Likely / Low-Medium | Verification, Turnstile, caps, kill switch |
| 12 | IndexedDB stash eviction or cross-browser verification | Likely / Low-Medium | Immediate download fallback; clear messages |
| 13 | AdSense rejection | Likely for tool pages / Low | Ads only on guides, later |
| 14 | Thin or scaled SEO content [S] | Possible / Medium | Few, rich pages |
| 15 | Biometric-law exposure | Unknown / Potentially High | Counsel; consent text; no retention of face data beyond job |
| 16 | Child-related content and illegal-content handling | Possible / High | Policy, reporting path, counsel |
| 17 | Single-developer capacity | Likely / Medium | Strict phase gates; avoid scope creep |
| 18 | Real `C` far above $0.02 because of 8× upscale | Possible / Medium | Measure; cap sizes |

### 22.2 Open questions (owner and data)

| # | Question | Resolve with |
|---|---|---|
| 1 | Current RLS and storage policies | Supabase dashboard; ordinary-user tests |
| 2 | Real Replicate cost per job and failure rate | Replicate dashboard |
| 3 | Hosting provider, region, function limits | Deployment console |
| 4 | Razorpay: international enabled? events enabled? fees? | Razorpay dashboard and contract |
| 5 | Search Console, GA and backlink data | §12.7 |
| 6 | Whether the repository is public and whether the credentials file was exposed | Git host settings |
| 7 | Commercial licences of all four models | Model cards, licensors |
| 8 | Legal entity, jurisdiction and tax registrations | Accountant and counsel |
| 9 | Keyword volumes and seasonality by country | Keyword Planner, Trends |
| 10 | Whether Replicate account is configured for no retention beyond the default | Replicate settings and docs |
| 11 | Real customer quality feedback and support volume | Support inbox |
| 12 | Whether ads would be acceptable to the brand | Founder decision |

---

## 23. Final Strategic Recommendations

1. **Do Phase 0 now.** Rotate the exposed credentials, close the cost and credit holes, correct the privacy copy, and settle the CodeFormer licence. Nothing else should ship first.
2. **Build the Photo Lab as the entry product.** Free, private, no upload, no account. Ship the shortlist in §6.6. Do not give away neural restoration for free.
3. **Move all money and job logic into the database and the server.** Ledger, atomic functions, webhooks, private storage. Do this **before** handing out intro credits.
4. **Use preview-then-unlock.** Process once at full quality. Show a reduced, watermarked preview. Unlock for a credit. Test it against one free clean result.
5. **Make likeness the headline differentiator.** Higher-fidelity default, a visible control, a face compare, and an honest note on limits.
6. **Price from data, not feel.** Pull the real AI cost. Use the `P_min` formula. Choose a payment route with an adviser, because tax and fixed fees change the minimum pack price.
7. **Sell pack-and-outcome, not subscription.** One-photo unlock, small pack, family pack. Show local currency and tax.
8. **Do not pursue AdSense now.** The expected per-session income is small next to direct conversion (§11.6), and it brings approval risk and consent cost. Revisit for guide pages only, after Phase 6.
9. **Grow organic traffic with four intent pages and a guide cluster.** Avoid keyword-variant pages and utility landing pages. Measure with Search Console from day one.
10. **Start in English for the US, UK and Ireland.** Add Germany only on evidence.
11. **Assign work by risk, and use tests and independent review as the real safety net.** Single owner per directory; freeze contracts at each gate.
12. **Treat unverified items as unverified.** Search volumes, RPMs, conversion rates, hosting limits and licences are open until the data in §22.2 exists.

### What the final architecture must be able to do without another rebuild

- Add new models, change the pipeline, or swap the AI provider through the registry.
- Add batch jobs, gift credits, referral and affiliate through new ledger reasons and job rows.
- Add currencies and packages through the catalogue.
- Add a language or market through content and price rows.
- Scale by adding a queue only if Postgres state and webhooks stop being enough.

---

## 24. Sources and Research References

**Date convention:** "Indexed date" is the publication date returned by the search tool for that page, or "n/d" when none was given. I read official pages and vendor sites in full where marked (read). Other entries are search-result snippets and summaries; I paraphrase them and quote nothing at length. Quality varies; weaker sources are flagged in the text. Third-party price and traffic claims should be re-checked before use.

### Internal
- `PHIXL_AI_COMPREHENSIVE_AUDIT.md` (Kiro CLI audit of the working tree at commit `cea3820`) and the repository files I re-read: `actions/restoreAction.ts`, `components/Plans.tsx`, `app/sitemap.ts`, `package.json`, `node_modules/next/dist/docs/` (proxy convention page present).

### AI model cost and platform
- Replicate pricing (read, 24 Nov 2026): https://replicate.com/pricing
- Replicate `microsoft/bringing-old-photos-back-to-life` page, approximate cost per run (read): https://replicate.com/microsoft/bringing-old-photos-back-to-life
- Replicate `sczhou/codeformer` model pages (cost per run snippets; fidelity parameter note): https://replicate.com/sczhou/codeformer
- Replicate `piddnad/ddcolor`: https://replicate.com/piddnad/ddcolor
- Replicate Real-ESRGAN variants and pricing summary (indexed 2026-11-12): https://models.litellm.ai/models/real-esrgan
- Replicate data retention (n/d): https://replicate.com/docs/topics/predictions/data-retention
- Replicate webhooks: https://replicate.com/docs/topics/webhooks
- CodeFormer licence text, S-Lab License 1.0 (non-commercial): https://github.com/sczhou/codeformer and mirrored licence file https://huggingface.co/spaces/bilegentile/test/blob/main/html/licenses.html
- Local-model licence summary (secondary; verify): https://localaimaster.com/blog/restore-old-photos-locally (2026-09 approx)
- Supabase pricing (read): https://supabase.com/pricing
- Supabase anonymous sign-ins and rate limits: https://supabase.com/docs/guides/auth/auth-anonymous (indexed 2026-09-03), https://supabase.com/docs/guides/auth/rate-limits

### Competitors and price anchors
- Remini pricing summaries: https://www.toolsforhumans.ai/ai-tools/remini-ai (2026-03-23); https://www.stork.ai/blog/best-ai-photo-restoration (2026-06-03); https://dbotmaker.io/review/remini (2026-11-12)
- MyHeritage help pages: https://www.myheritage.com/help/en/articles/12852484-what-is-and-how-do-i-use-the-myheritage-photo-enhancer (2026-07-21), https://www.myheritage.com/help/en/articles/12852514-what-is-photo-repair (2026-07-21), https://www.myheritage.com/help/en/articles/12852501-what-is-myheritage-in-color; price summary: https://rottenwifi.com/services/myheritage-in-color/ (2026-10-07)
- VanceAI: https://vanceai.com/pricing/ (n/d); https://vanceai.com/posts/restore-old-picture-with-best-ai-picture-restorer/ (2026-07-10); https://www.toolsforhumans.ai/ai-tools/vance-ai (2026-03-24)
- Hotpot: https://hotpot.ai/restore-photo (n/d); https://www.itechguides.com/products/hotpot-ai-photo-restorer/ (2026-10-07)
- Wondershare Repairit online: https://repairit.wondershare.com/photo-repair/restore-old-photos-online-free.html (n/d, vendor claim); face-change explainers https://repairit.wondershare.com/faq/why-ai-photo-restoration-changes-faces.html (2026-10-29), https://repairit.wondershare.com/faq/restore-old-family-photo-without-changing-faces.html
- restoreold.photos (read): https://www.restoreold.photos/
- Adobe Photoshop online enhancer: https://www.adobe.com/gt/photoshop/online/photo-enhancer.html (n/d)
- Fotor: https://www.fotor.com/features/photo-restoration/ (not verified)
- Human restoration prices: https://www.restoremyphotos.co.uk/ (n/d); https://supaphoto.com/how-to-restore-photos/ (2026-09 approx); https://memorycherish.com/best-affordable-photo-restoration-2026/ (2026-08-01); https://www.vectordesign.us/photo-restoration-cost/ (2026-11-12); https://www.imagerestoreai.com/cities/photo-restoration-cost (2026-09-16)

### Advertising
- AdSense eligibility: https://support.google.com/adsense/answer/9724 (n/d)
- Google publisher policy, ads on screens without publisher content: https://support.google.com/publisherpolicies/answer/11112688 (n/d)
- Google EEA/UK/Switzerland consent requirements: https://support.google.com/adsense/answer/13790256 (2024-07-31), https://support.google.com/adsense/answer/7670013
- AdSense RPM definitions: https://support.google.com/adsense/answer/6157296, https://support.google.com/adsense/answer/112032
- Tool-site approval anecdote (Google Community, 2023): https://support.google.com/adsense/thread/235576832/how-do-i-get-approved-google-adsense-for-my-tools-website
- RPM context (secondary): https://www.outrank.so/blog/adsense-revenue-calculator (2026-10-19)
- "Screens without publisher content" explainer (secondary): https://webmatrices.com/post/then-vs-now-google-served-ads-on-screens-without-publisher-content-102 (2026-10-18)

### SEO
- Google spam policies (scaled content abuse): https://developers.google.com/search/docs/essentials/spam-policies
- Scaled content commentary (secondary): https://seomatic.ai/resources/scaled-content-abuse (2026-10-14)
- Pica resize library: https://github.com/nodeca/pica; heic2any: https://github.com/alexcorvi/heic2any
- iOS canvas limits (conflicting community sources): https://github.com/wojtekmaj/react-pdf/issues/1149; https://copyprogramming.com/howto/html5-canvas-js-not-working-on-ios-safari

### Privacy, tax and payments
- UK ICO storage and access technologies guidance: https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guidance-on-the-use-of-storage-and-access-technologies/about-this-guidance/
- UK Data (Use and Access) Act cookie changes, in force 5 Feb 2026: https://www.stevens-bolton.com/insights/102mqbh/the-data-use-and-access-act-2025-cookies-what-is-changing-and-what-you-need-t/ (2026-09-28); https://www.mayerbrown.com/en/insights/publications/2025/06/the-data-use-and-access-act-pecr-reform-rules-relating-to-electronic-marketing-and-cookies-in-the-uk (2025-06-30); https://www.osborneclarke.com/insights/regulatory-outlook-may-2026-data-law (2026-06-16)
- UK VAT on digital services to consumers: https://www.gov.uk/guidance/the-vat-rules-if-you-supply-digital-services-to-private-consumers
- India DPDP phasing: https://www.legal500.com/intelligence/india/privacy/dpdp-2026-reality-check-why-most-companies-are-still-non-compliant (2026-10-27); https://www.qodequay.com/dpdpa-compliance-timeline-phases-deadlines (2026-10-14)
- Razorpay international payments: https://razorpay.com/docs/payments/international-payments/; fees context https://razorpay.com/blog/multi-currency-card-payments-for-indian-businesses-currencies-rates-conversion/ (2026-08-19); EEFC https://razorpay.com/blog/what-is-an-eefc-account/ (2026-07-30); MoR comparison https://razorpay.com/blog/razorpay-international-vs-merchant-of-record-india/ (2026-11-06); FIRC note https://razorpay.com/blog/accept-international-payments-payment-links/
- Merchant-of-record fees (secondary): https://comecero.com/blog/paddle-vs-lemon-squeezy (2026-07-24); https://resources.rework.com/tools/billing-revenue/paddle-vs-lemon-squeezy (2026-08-24)

### Gaps in sources
No primary data was available for: keyword volumes, Google Trends, domain authority, real competitor conversion rates, real AdSense RPM for this niche, Phixl's own traffic, revenue and cost. Every figure that depends on these is labelled [E], [A] or [U].
