# PhysioSidekick · paused technical handover for GPT-6.1 High Work
6 December 2026, Europe/London

## Handoff instruction

**Paused by Andrew. This document is a checkpoint, not authority to run Work,
continue development, inspect Cloudflare, create fixtures, upload versions or
change traffic.** Do not start any of these until he explicitly resumes the work.
The sole ongoing project watch is the existing GetFTR enquiry reply check;
notify privately on a substantive reply, do not send a reply or accept terms.
There was no substantive reply at the last scoped check. No new automation,
paid service, credential or operator action is needed for this handover.

Use `Scouseandy2-0/evidence-physio-pal`, branch
`fix/email-recovery-20261202-163755`, application directory `sidekick/`.
The exact **application and QA code checkpoint** is
`511e692bb91053326dac6d2b2bdab772c075fa0a`; the documentation-only handover
commit may be its descendant. Read the newest branch history first and do not
overwrite later work. Canonical operational references:
[launch checklist](CONSOLIDATED-LAUNCH-GATES-2026-12-06.md),
[full baseline runbook](FULL-ASSET-BASELINE-V1.md),
[historical provenance](ORIGINAL-DEPLOYMENT-PROVENANCE-2026-12-06.md),
[inactive staging and post-check](PROTECTED-PREVIEW-PROMOTION-DECISION-2026-12-06.md).

## Exact deployment state and release inputs

| Item | Verified state or pin |
| --- | --- |
| Incumbent | Worker `physiosidekick-preview`, protected workers.dev preview, `49165ebf-543b-4a10-be51-1a5bab44eb19` at 100% in the latest Mac receipt. |
| Inactive scoped candidate | `a0667ea8-487c-496d-b92e-aab38e6e997f`; exact code SHA-256 `d4fc43034086d781e0b00130543f2cafd466fc3798a27aa50d907410bcdc5320`. Preserve; backing asset inventory not attested. |
| Inactive typed-compatible rollback | `36b74f3d-52d6-443c-abde-1e42ede466ae`; SHA-256 `50253435b339328f3a66aa0943900d365a31a17c381c4678724e41a0f378ce2f`. Preserve. Neither main inactive version had traffic assigned. |
| Runtime and controls | Compatibility date `2026-11-30`, no compatibility flags; existing production-equivalent preview authentication/owner-transition and account controls unchanged, Worker-first `ASSETS`, existing main D1 binding untouched, workers.dev normal preview protected, extra Version URLs disabled. Billing and optional pilots off. Latest receipt did not prove other zone routes. |
| Backing baseline v1 | [Pinned record](../release/full-asset-baseline-v1.json): 63 paths, 14,711,291 bytes; exact canonical JSON request-body SHA-256 `8f47e119cd0aec166f54caaee4a5c57a7dd9a38928e4c34b3b0c41f74b235094`. The `fallback` section of the [full file ledger](../release/historical-asset-reconstruction-2026-12-06.json) has every path, size, file SHA-256 and provider-format hash. Source `2d5a81a01efa0e7a1866a9ea1a2af284a698456b`. |
| Separate overlay layer | [32 pinned effective assets](../release/main-scoped-promotion-2026-12-06.json), applied by the exact Worker. Not a substitute for the backing inventory. Keep `/owner-account.js` as protected Worker-embedded content; the archived Worker inserts one exact script tag into the authenticated home shell, so verify shell bytes minus only that insertion and verify the script separately. |
| Legacy uncertainty | First full upload: `8d675a2b6777f9ce1acbaaa289510a175bf4b841`, Cloudflare version `7b370646-4a95-4650-bccd-bc1fe21a69d1`. Later 2 December full build was the fallback source above. Both pinned reconstructions contain 60 committed paths plus 3 generated files. GitHub had no original asset archive; the Mac scan has historical 62-path Wrangler lists but no complete authoritative manifest/retention chain. Two identified older logs predate `anatomy-practice.js`, a dependency in the later build; retain it. Unknown legacy paths or different historic bytes are not ruled out by reproducibility or the hosted candidate pass. |

The v1 JSON still marks `hostedVerified:false` and `deploymentAllowed:false`;
the former means **the combined candidate and same-D1 rollback gate has not
passed**, not that the candidate has never passed. Preserve the backing
baseline and existing anatomy exactly; no new anatomy, clinical claims or
patient data.

## Reproduction reference · only after Andrew resumes work

The following is for a future authorised session, not a Terminal request now.
Use Node **24.22.3**, Wrangler **4.169.1**, a private throwaway directory,
and the existing lockfiles. Checkout the pinned code and an independent
historical worktree. Run `npm ci --no-audit --no-fund` and
`npm run build` within each worktree's `sidekick/`; also run
`npm run build:preview` in the code worktree. This is local only; no cloud
token should be present.

```bash
git -C /private/code worktree add --detach /private/historical 2d5a81a01efa0e7a1866a9ea1a2af284a698456b
(cd /private/historical/sidekick && npm ci --no-audit --no-fund && npm run build)
cd /private/code/sidekick
npm ci --no-audit --no-fund
npm run build
npm run build:preview
node scripts/prepare-full-asset-baseline.mjs /private/historical /private/baseline-package
node scripts/rehearse-private-beta-hosted.mjs --full-baseline /private/baseline-package/full-assets
```

Paths above are placeholders to replace with verified new writable local
paths. The package seals the archived dependency notice and checks both
generated bundles, all 63 bytes/hashes and known dependencies. The original
and later Linux baseline builds matched their ledgers; the Mac build also
passed pinned full-manifest preflight. Rollback changes only the Worker
version on the same fictional database in the test. Existing accounts,
secrets and main D1 must not be rewritten.

## Evidence: what passed and where it stopped

| Run / source | Verified result | Remaining uncertainty |
| --- | --- | --- |
| Local exact candidate/floor and protected fixture | Both preserve expected module hashes; lockfile, dependency checks, 63 backing hashes per variant, 32 overlays, legacy alias/owner script and sign-in checks, isolated fictional save, typed same-D1 rollback and stale-client rejection. Wrangler fixture dry-runs confirmed exact modules; then the diagnostic runner was rehearsed locally. | Local results do not prove hosted rollback. |
| `701aedd` full disposable hosted run | Candidate `514db973-a28c-4d36-9510-cc274fdb6743` passed all 63 backing assets, all 32 effective overlays, protection/legacy checks and a fictional save. Both disposable resources removed; incumbent same at 100%. | Stopped at same-D1 rollback before its asset pass. Older receipt has no failing route or smaller step. |
| `76f8bbb` targeted hosted retry | Preflight and candidate edge readiness passed. At candidate fictional sign-in/workspace phase there was HTTP 404 where a gate read expected 401. Candidate and rollback are null for this attempt; both disposable resources removed, main and Version URL setting unchanged. | No failing pathname or response provenance in that receipt. Do not infer Cloudflare, authentication or missing assets as the root cause. Rollback did not start. |
| `511e692` diagnostic-only changes | Adds disposable phase markers, path/status-only redacted evidence, and bounded retries for a confirmed Cloudflare 1042 edge read or known stale candidate phase during rollback. An app 404 or unattributed response fails; sign-in POST and workspace PUT are never replayed. Local rehearsal passed. | No additional hosted run after this change. |
| Owner acceptance of prior exact scoped fixture | Reported Help & Support, Terms and Cancellation on both MacBook and iPhone; earlier physical cross-device saving also passed. | Do not claim separate physical export, accessibility or full visual sign-off for this exchange. It is not a hosted rollback nor an independent clinical/security review. |

## Release sequence if reopened later

1. Preserve the first hosted candidate pass. Unless new evidence or byte changes
   justify a different approach, the only outstanding hosted check is the typed
   rollback with a fresh fictional D1. The old test D1s were deleted on purpose.
   The reviewed Mac launcher is
   `scripts/start-mac-full-baseline-rollback.sh`. It locates the exact first
   sanitised receipt and locally rechecks the sealed assets and artifact pins.
   With separate approval, recreate a candidate fictional save, then on that
   same disposable D1 verify rollback asset hashes, typed readback, isolation
   and stale-write protection. Require active variant evidence and verified
   removal of both temporary resources before proceeding. Do not ask Andrew
   to run it while paused; do not repeat the full candidate scan.
2. Before any new inactive main uploads, obtain separate approval acknowledging
   the unresolved legacy-asset uncertainty. If any new required legacy path
   is found, stop and account for it; do not waive the preservation gate.
   Use the explicit **complete** manifest rather than blind `keep_assets`.
   Preserve main configuration, authentication, the same D1 binding and secrets
   by authorised reference; reject an unverified latest-version binding source.
   Use version-only uploads (`assets.jwt`, strict inheritance), floor first,
   never the immediately deploying endpoint. Manifest upload receipts and
   exact code/settings/no-Version-URL readback are both needed. The offline
   multipart material is in `scripts/full-baseline-version-metadata.mjs`;
   it is not an automatic main uploader.
3. Only after separately authorised 100% promotion of exact verified IDs, reuse
   `scripts/run-promoted-scoped-preview-readonly.sh CANDIDATE_UUID FLOOR_UUID`.
   Check main traffic, settings, anonymous denial, signed-in overlays and
   three footer pages. Any failure holds further work; switch only to the
   compatible typed floor if previously authorised. Never restore main D1
   or turn on optional flags to make a release check pass.

## Separate Stripe sandbox gate

[Existing test-only handoff and receipt checks](STRIPE-TEST-ONLY-LIFECYCLE-HANDOFF-2026-12-06.md).
Earlier genuine sandbox checks: hosted Checkout and signing seam for their
fixtures, portal, cancellation/refunds and cancellation email. The current
lifecycle also passed local signed-event/duplicate/failure/expiry tests on
synthetic data with the real SDK verifier and mocked provider. **The genuine
test-clock renewal, declined payment and terminal state on the separate
test-only handler remain open.** Do not use a live connected account.

- Future run only after approval: verify named CLI profile
  `physiosidekick-qa`, independently pinned sandbox identity, test-mode
  balance and exact GBP £7.99 monthly / £79 annual sandbox prices. Do not
  change existing portal, prices, payment settings or any real records;
  do not expose a handler or enable email, checkout or live billing.
- Use a marked fictional customer and clock, wait for clock ready at each
  advance, and query invoices by the fixture (general invoice lists can
  omit clock-generated invoices). Allow the usual simulated draft hour
  before expecting finalisation. Verify paid renewal and exact provider
  period, send genuine signed snapshot events to the isolated loopback
  handler, then prove decline on renewal and no new paid term. Verify
  subscription-level default payment method rather than assuming the
  customer's failing default takes precedence.
- **Keep the two clocks separate.** Webhook signature expiry stays on wall
  time. Use `membershipFor(request, env, now)` with an explicit simulated
  test time only in the fictional harness to verify the persisted paid
  period immediately before and at expiry, before a failed renewal can
  zero `paid_until`. Then independently observe failure and terminal
  cancellation/expiry. Label any local replay with the same event ID as
  a controlled duplicate, not a second provider delivery. Cleanup the
  fictional clock/customer/handler and confirm no notices or live activity.
  No runnable provider session or manual action is authorised now.
- Provider references: [test clocks](https://docs.stripe.com/billing/testing/test-clocks/api-advanced-usage),
  [test declines](https://docs.stripe.com/testing#declined-payments),
  [retry payment-method order](https://docs.stripe.com/billing/revenue-recovery/smart-retries#payment-method-ordering),
  [signed webhooks and local listener](https://docs.stripe.com/webhooks).

## Separate research and synchronisation gates

[Exact one-switch activation and rollback matrix](SEPARATE-PILOT-RELEASE-GATES-2026-12-06.md).
No activation is part of the base release or authorised now.

- OpenAlex: existing approved Free account/key, private server-side only.
  Retain **40/day and 4/min**, no purchases, unkeyed workaround, increased
  quotas or credential sharing. Prior isolated hosted provider test passed;
  its temporary secret was removed. Still need exact-pilot bounded provider
  success/fallback evidence in approved scope before activation.
- Crossref: exact DOI status lookups only, **30/day and 15-second gap**.
  Test confirmed notice, unknown, 429/outage. No guarantee of research
  quality from an absence of warnings. Existing normal research/saved
  workflows stay intact; GetFTR access and OpenAthens remain legitimate
  links, no claim of unverified entitlements or use of personal credentials.
- DOI-only creation: keep off until verified same-D1 typed reader/floor;
  demonstrate fictional create/read/appraise/CPD/export and legacy stale
  protection. Rollback disables new writes while retaining read/export.
- Institutional/library and learning preference sync: separate approvals
  and isolated account identity, cross-device conflict handling, logout,
  recovery and deletion/export checks. No cross-user or hidden credential
  sync; no destructive D1 reversal.

## Continuing restrictions

£0 additional spend. No Work/Codex start or delegation without separate
instruction, no public deployment/access, no live billing, no credentials
in chat or commits, no patient or real user records in fixtures, no
unlicensed content, and **anatomy development stays suspended**. Existing
clinical and security owner approvals do not replace independent human
review; use the consolidated launch checklist. No manual requests today. Archived anatomy history, including the Alvar V1–V8 stop decision, remains in the [separate anatomy handover](ANATOMY-WORK-HANDOVER-V1-V8-2026-12-06.md); this is not permission to resume it.
