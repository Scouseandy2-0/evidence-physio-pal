> **Evening checkpoint, 2 December 2026:** see [current autonomous handover](autonomous-2026-12-02.md). Anatomy visibility/revision, recovery usability and privacy source changes are deployed from source 8d675a2 as Worker version 7b370646-4a95-4650-bccd-bc1fe21a69d1, evidenced by the Mac runner; 338 Node tests and 19 public security checks pass. Authenticated/device acceptance remains open. New 4.0 candidate QC found an ethmoid zero-area face; existing runtime geometry remains unchanged. Older branch/version/count statements below are historical.

# PhysioSidekick continuation and authoritative handover

2 December 2026. Read this first, then COMPLETION-STATUS.md for the product background. Preserve fixed V1-COMPLETION.md scope, existing blue identity and PhysioSidekick+ name. No public launch, purchases, live payments, new invitations or clinical approvals were made by this continuation.

## Current deployment — confirmed

Runtime source `1c1e0fc4e9fdc1a4e1f6181ef3c3bd6ab3e5cada` is deployed as **`e4c4afc8-b4b3-45d3-a410-c60c31c459f1`**, 100% traffic. This is the native authentication-form origin fix; [root cause, browser regressions and hosted evidence](login-origin-fix-2026-12-02.md). All 16 public checks pass independently on recheck. The Mac runner confirmed no pending migrations and preserved owner workspace hash/revision; existing migration 0004 and both owner guards remain applied. Actual Safari sign-in/record acceptance is still to be observed after reloading the old login page.

Previous version `61b91dfc-05bd-40f7-a07f-a28009bf3d87` deployed source `85ea8f9` and is the Worker rollback target. See [deployment history](deployment-2026-12-02.md) for private-backup location and remaining authenticated/device acceptance. Later documentation changes do not require a runtime redeploy.

## Earlier access limitation and MacBook handoff

The owner completed dashboard sign-in and approved a narrowly scoped Wrangler connection (account/user read, Workers scripts write, D1 write). The Cloudflare confirmation page showed authorisation granted, but the selected execution environment blocked the CLI's connection to `https://dash.cloudflare.com:443` by network policy. `wrangler whoami --json` subsequently reported `loggedIn:false`; no credential file was created. Further approvals in this remote session are not a verified remedy.

Authenticated dashboard evidence supersedes the older deployment assumption below: active version prefix **10d2abec**, 100% traffic, message `review/opencode-2026-11-30 3f0d2d8 disabled-account login disclosure fix`, created 2 December 2026 at 00:54:47 UTC. D1 is `physiosidekick-preview-db`, ID matching wrangler.jsonc; its dashboard offers a seven-day Time Travel window. A current recovery bookmark was obtained read-only. At that point no portable export, migration or deployment had been completed; the later MacBook run above closed those steps.

The owner is using the **MacBook**. Do not assume the iMac's Documents checkout exists there. `scripts/bootstrap-mac-preview.sh` downloads a fresh immutable GitHub source archive into a new temporary directory. If needed it prepares an official temporary Node 24 runtime, verifies the published SHA-256 and leaves system shell settings unchanged. It does not clone over an existing folder. Supply a reviewed full source SHA through `PHYSIOSIDEKICK_SOURCE_REF`; the final response pins the actual helper commit.

`scripts/deploy-protected-preview.sh` checks the preview target, gate-first asset routing, multi-account mode, rate limiter and closed billing; runs install/audit/tests/build/package checks; uses ordinary local Wrangler authorisation if required; captures deployment history and a recovery bookmark; exports D1 to a private `~/Documents/PhysioSidekick-Backups/` folder; restores that export locally; applies the preview migration; exports again and checks owner data hash/revision and both triggers before uploading the complete Worker/static-assets version. Hosted public checks run after upload. It never automatically restores a database. If records change during migration it stops before deployment and retains evidence for review. Manual authenticated acceptance remains separate.

The deployment runner has four offline orchestration regressions using fictional SQL exports and stubbed npm/Wrangler commands. They verify backup-before-mutation ordering, rejection of unreadable exports, stopping on changed owner records without an automatic restore, and blocking unsafe billing configuration before external commands. They do not prove a provider deployment. Shell syntax and the non-network `--check-only` target guard are validated separately.

## Repository and deployment state

- Repository: Scouseandy2-0/evidence-physio-pal; application: `sidekick/`; branch: `review/opencode-2026-11-30`.
- Recovered baseline: `3f0d2d8` (newer than supplied `781a33f`). OpenCode had completed the IS-A audit and a disabled-account password-disclosure fix. Its clean baseline independently passed 306/306 tests.
- Security implementation committed to GitHub as `9177e9e`. Subsequent continuation changes are at the current branch tip; use `git log -1` rather than guessing a source SHA from a historical note.
- Current remote deployment is `e4c4afc8-b4b3-45d3-a410-c60c31c459f1`, source `1c1e0fc`, ACCOUNT_MODE=multi and 100% traffic, independently confirmed in the authenticated dashboard.
- Stable protected preview: https://physiosidekick-preview.theconfidentphysio.workers.dev . Current unauthenticated hosted checks pass 16/16. This tests access denial and headers, not new-source deployment, successful login, workspace persistence or migration application.
- **Runtime source and migration are deployed.** The MacBook supplied the working CLI route; this remote workspace still lacks a usable Wrangler session. Do not deploy the separate legacy Sites app or change audience/authentication to work around that.
- New app release label: `2026-12-02-account-reflow`. Billing stays hard-disabled in the independent preview. The live-only Stripe connector was rechecked; no isolated sandbox account was exposed and no live operation was performed.

## Implemented changes

1. Invite registration creates an account and claims the code in one D1 transaction. Availability, expiry and email binding are checked again after password hashing. Concurrent use, revocation, expiry and partial-write failure cannot leave a new orphan account. Transactional storage is required; storage failures return a generic response without SQL details.
2. Migration `drizzle/0004_owner_guards.sql` prevents deletion, disabling or demotion of the final active owner at the database mutation. Existing friendly prechecks remain. Transactional deletion rolls back workspace/membership/session removal if a stale precheck reaches the guard. The migration has now been applied remotely and independently verified; keep it present for this source.
3. Narrow-screen grid sizing and heading wrapping fix enlarged-text overflow on Overview and account sign-in. The preview-gate heading uses the same wrapping safeguard. No source CSP, authentication or entitlement protections were relaxed.
4. `scripts/audit-accessibility.mjs` provides a repeatable 66-case automated local audit: eight initial application routes plus account login, registration and the preview gate, at 320/768/1280px and 100%/150% root text. It records actual headings, axe findings, browser errors and document overflow. It does not exercise every populated state or replace manual accessibility acceptance.
5. `scripts/audit-bodyparts3d.py` provides a checksum-pinned official archive/compound crosswalk, constituent coverage, per-file candidate geometry hashes, basic QC and six illustrative samples. Existing GLBs, catalogues, reference content and licence labels are unchanged.
6. Source-link auditing no longer treats an HTTP 203 non-authoritative response as verified source content, or a browser-check page as a reachable original paper. A regression covers the observed PMC response and restricted/missing cases.

## Corrected anatomy finding

The earlier `7/167` IS-A result compares **group concept IDs to OBJ header concepts**. It is reproducible as that narrow comparison, but it understates usable candidate muscle geometry. Current catalogue selections have 428 unique constituent source IDs, including four BP IDs; 424 are FMA IDs.

The official `isa_element_parts.txt` crosswalk and actual IS-A ZIP establish:

| Measure | Skeletal selections | Muscle selections |
| --- | ---: | ---: |
| Current selectable entries/groups | 242 | 177 |
| Unique constituent IDs | 242 | 428 |
| Constituent IDs with every mapped OBJ present | 239 | 336 |
| Groups with all constituents mapped | 239 | 136 |
| Groups with some but not all constituents mapped | 0 | 5 |
| Groups with no current constituent mapping | 3 | 36 |

The five partially mapped muscle groups are Longus colli, Spinalis, Interspinales, Intertransversarii and Flexor pollicis brevis. Unmapped groups include facial, trunk and hand/foot structures; the exact per-selection gaps are retained in the JSON report. Missing IDs do not prove structures are absent under other legitimate identifiers.

Official IS-A archive: 2,234 OBJs; this downloaded copy has 1,658 distinct FMA header concepts (the older unpinned note said 1,659). ZIP SHA-256: `ac7d9ab0b3d75b4c75445f0f39e3782f309bbb321d2191f449773107ae504793`. Input hashes, source URLs and per-file records are in [the machine-readable audit](bodyparts3d-isa-crosswalk-2026-12-02.json).

The combined candidate subset has 593 distinct files, 197,803,457 uncompressed OBJ bytes, 1,814,717 vertices and 2,550,106 polygon faces. Basic parsing found no nonfinite vertices, out-of-range face indices or repeated-index faces. This does **not** check zero-area faces, topology, anatomical identity, laterality, head separation, attachment accuracy or surface quality. Raw OBJ volume is not a GLB/browser payload measurement. Do not serve this full-resolution set directly to phones.

The official DBCLS licence and download pages were independently reopened. They state CC BY 4.0 for the official database. Retain the specified DBCLS attribution, licence link, input hashes, change notices and per-asset provenance. This does not relicense existing 3.0/OrganUI derivatives or certify every alternative third-party asset.

**Feasibility:** a substantial low-licence-cost bone/muscle refresh is plausible; a complete professionally usable atlas is unproven. Evaluate only in an isolated candidate pipeline. First resolve the 41 incomplete muscle groups, optimise meshes and validate small structures, then use one explicit coordinate transform and perform independent anatomical/mobile checks. Existing skeleton and muscle GLBs were centred separately and use display scales 0.0025 and 0.004 respectively; they cannot simply be overlaid at identical scale. A hybrid with retained 3.0 geometry is possible in principle but must preserve its separate share-alike obligations and pass alignment/review. Z-Anatomy remains a subset candidate, not blanket-cleared commercial content: its recorded mixed/noncommercial assets must be excluded or separately authorised. No new alternative assets were imported.

## Verification and its limits

- Node regression suite: **319/319**; Python crosswalk/QC tests: **3/3**.
- Syntax, production build, independent preview build and both packaged Worker checks pass. Drizzle migration consistency check passes. Dependency audit: zero known vulnerabilities.
- Automated local accessibility: **66/66** configurations have no selected axe violations, document overflow or uncaught browser errors. Chromium and axe versions are in [the report](accessibility-2026-12-02.json). CSP bypass exists only in the local audit context to inject axe; deployed CSP is checked separately and unchanged.
- Existing hosted preview: **16/16** public security checks pass. No owner/reviewer credentials were available for a hosted authenticated run. No real account rows were created or removed.
- Live research re-audit: **7/10 scenarios passed**, including all four exact records, DOI lookup, empty results and a simulated primary outage using the real PubMed backup. Topic pagination and open-access checks could not complete because providers timed out/throttled; the combined author/title/trial check reported a mismatch. Targeted follow-up returned five PubMed records; PMID 34265255 carried Pragmatic Clinical Trial/Equivalence Trial labels rather than the literal RCT label required by the old audit assertion. NLM documents automatic publication-type hierarchy expansion (https://pubmed.ncbi.nlm.nih.gov/help/#publication-type-pt), which explains this observation. The app preserves the actual labels; a new regression prevents fabricating an RCT label. The original failed live audit is retained unchanged; future audit work must distinguish provider hierarchy from exact-label requirements without weakening clinical evidence checks. The failed scenarios remain failed in `research-audit-2026-12-02.json`. Source links: **19/21 reachable**; PubMed help timed out and the PMC shoulder paper returned HTTP 203, now correctly recorded as content-unverified. Availability is not source currency, clinical approval or evidence that the full text was read.
- Existing mock Stripe SDK/webhook tests run in the full suite. Provider Checkout, renewal, failed payment, cancellation, SCA, webhook delivery and account recovery remain unverified in a real sandbox. Never substitute live mode.

## Safe preview deployment and rollback

On an already authorised local checkout with Wrangler access:

1. Fetch this branch and preserve any newer/uncommitted OpenCode work. Run the full regression/build checks below.
2. Record `wrangler deployments list` and the version receiving traffic. Export the dedicated preview D1 database to a private ignored path. Verify the export with `npm run verify:backup`; do not commit it or print account contents.
3. Apply only the preview migration: `npx wrangler d1 migrations apply physiosidekick-preview-db --remote --config wrangler.jsonc`. Confirm both `accounts_keep_active_owner_*` triggers and migration 0004 exist. No legacy/Sites database change.
4. Deploy only `physiosidekick-preview` with the existing secrets, D1 binding, rate limiter and ACCOUNT_MODE=multi. Keep both billing flags false and version URLs disabled. Run `npm run verify:hosted`.
5. In an authorised session verify the release label, login, existing fictional owner workspace, isolated disposable reviewer lifecycle and account exports. Record exact source SHA, Worker version, migration evidence and results privately. Do not delete a valuable account or deliberately exhaust the owner's limiter for testing.
6. If needed, use `wrangler rollback <recorded-version>` for the Worker. The additive guards are compatible with the previous account code; do not drop them merely to roll back the Worker. Database recovery remains a separate reviewed restore to a clean database, with hash/revision verification, not an in-place destructive experiment. Keep the preview gate throughout.

Local validation, from `sidekick/`:

```sh
npm ci
npm test
python3 -m unittest discover -s tests -p '*_test.py'
npm run check
npm run build
npm run build:preview
npm run verify:deployment
node scripts/check-built-preview.mjs
npx drizzle-kit check
npm audit
npm run verify:hosted
```

Optional browser QA dependencies can live outside the project: install `playwright@1.62.1` and `axe-core@4.14.1` into a temporary npm prefix, install its Chromium browser, and set `PHYSIOSIDEKICK_QA_MODULES` to that prefix's `node_modules`. Run `node scripts/audit-accessibility.mjs`. This session used `@sparticuz/chromium@158.0.0` because the ordinary browser download was unavailable; the script supports that optional package too. The runtime's Playwright can be used as a fallback. Audit results describe Chromium, not Safari.

For anatomy, download the official IS-A ZIP and `isa_element_parts.txt` from the DBCLS download page into scratch space, then:

```sh
python3 scripts/audit-bodyparts3d.py \
  --archive /private/tmp/isa.zip \
  --elements /private/tmp/isa_element_parts.txt \
  --archive-url https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/isa_BP3D_4.0_obj_99.zip \
  --elements-url https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/isa_element_parts.txt \
  --output /private/tmp/bodyparts3d-audit.json
```

Compare input hashes before treating a rerun as the same dataset. The script never imports or replaces runtime assets.

## Remaining work, readiness and decisions

**Next autonomous tasks:** authorised in-app acceptance of the deployed version when a preview account session is available; isolated anatomy optimisation/registration trials and legitimate identifier remapping; real Stripe sandbox matrix once a sandbox is connected. Do not repeat the completed full archive download without a reason or redo the old group-ID-only investigation.

**Independent review:** existing 419-row anatomy workbook, six FCP packs, five student units and 43 discussion items still have blank reviewer/decision/date fields. Qualified reviewers must assess actual geometry/laterality, source currency, wording, O/I/innervation/action and educational boundaries, resolve corrections and record version/scope/date. No independent approval is implied by tests or references.

**Human/device checks:** actual iPhone/iPad Safari and Mac same-account persistence, VoiceOver reading/focus/structure selection, keyboard flows, 200% text/400% zoom and manual WCAG 2.2 AA, slow/offline/recovery handling, CPD review-date editing/removal and due/future grouping, calendar reminders, and PDF/Word opening/export variations. Preserve prior real-iPhone evidence separately; this continuation adds no physical-device acceptance.

**Governance/commercial:** verify ICO amendment/status privately, direct Cloudflare and email supplier/DPA/transfers/log/retention evidence, rights/complaints/erasure and restore exercises, independent security review, production identity/recovery/MFA and monitoring, supplier/content licence clearance and legally reviewed final terms/privacy/refunds/tax arrangements. No blanket UK GDPR, clinical, legal or commercial approval is claimed. Non-VAT status remains unchanged.

**Owner decisions:** accept any future paid anatomy/vendor contract and its ongoing cost; approve the final reviewed release and audience when all gates pass. No decision or spend is needed to retain these source improvements. Public/commercial launch remains May 2027 at the earliest and explicitly held.

**Readiness:** useful for an owner-controlled, known-reviewer development preview, with the new safeguards deployed and authenticated/device acceptance still pending. Whole-product closed-beta acceptance remains conditional on anatomical/content, security, device and operational evidence. It is not ready for public registration, paid subscriptions or a claim of a comprehensive reviewed atlas.
