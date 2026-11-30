# PhysioSidekick — current completion status

Updated 30 November 2026. This is the current developer status; older dated checkpoints in TODO.md are historical. Fixed V1 scope remains V1-COMPLETION.md. Business/privacy updates are recorded in BUSINESS-AND-PRIVACY.md and PRIVACY-OPERATIONS.md. Current development head: 30 November 2026 audit/workflow pass (not deployed). Last confirmed live preview: Sites version 46, `2026-11-29-completion-pass`.

## OpenCode recovery and independent preview review — 30 November 2026

The original OpenCode snapshot is preserved on `recovery/opencode-2026-11-30` at `780fe2d`, one commit ahead of the original development baseline `3db075c`. Further review changes are isolated on `review/opencode-2026-11-30`; neither the original development branch nor the deployed Sites application has been updated by this review.

- Recovered changes add a private single-owner Cloudflare Worker/D1 configuration, static-asset routing, a password gate with HMAC-signed expiring cookies, preview build tooling and authentication tests. They also add keyboard focus trapping, mobile scroll offsets and plan-table layout adjustments. Owner-provided authenticated Wrangler output now confirms the Worker and separately named D1 database exist; the database ID matches the configuration. Latest listed deployment: 30 November 2026 17:05:09 UTC, version `84e4d45c-6cea-4641-9a24-6caf8ef0943e`, 100% traffic. Remote migration listing reports no pending migrations. Subsequent authenticated Wrangler checks confirm that this version still receives 100% of traffic, the secret names `PREVIEW_PASSWORD` and `PREVIEW_SESSION_SECRET` exist (values were neither requested nor inspected), and the remote database contains `_cf_KV`, `billing_events`, `d1_migrations`, `memberships`, `privacy_requests`, `sqlite_sequence` and `workspaces`. Table presence is not proof of schema correctness or working persistence. The owner-provided Cloudflare dashboard screenshot confirms the configured independent preview URL `https://physiosidekick-preview.theconfidentphysio.workers.dev/`, ASSETS and DB bindings, and Ready deployment status. The deployed source commit remains unverified; subsequent owner screenshots document functional access and persistence below.
- Review found that same-origin URL normalization could produce a network-path redirect. Commit `775ab56` rejects normalized network-path targets, forces authenticated responses to be private/no-store and preserves existing Vary dimensions.
- Commit `eb817d0` adds regression cases for those changes and makes the signature-tampering test deterministic. These tests have now passed in GitHub Actions.
- The preview injects one fixed identity. It must not be used for multi-user or paid access, actual customer data, or identifiable patient information. Keep billing disabled and do not attach the production database.
- Before relying on the remote preview, verify the separate D1 database and migration state, rate-limit login attempts (or place the preview behind independently enforced Cloudflare Access), confirm no unprotected asset or alternate hostname bypasses the gate, review session revocation and logout, and verify the actual Worker build, login and authenticated API/asset routing. A separate production-grade identity and account-isolation design remains necessary. Do not enable Stripe webhooks or payments in this owner-only preview.
- Accessibility changes need browser verification, especially Tab/Shift+Tab wrapping, disabled/hidden and inert controls, restoration of focus when dialogs close, visibility under fixed navigation, and mobile plan-table scrolling. Automated accessibility results from the previous baseline do not verify these new changes.

**Automated verification:** [GitHub Actions run 46484397261](https://github.com/Scouseandy2-0/evidence-physio-pal/actions/runs/46484397261), source `19c8f8d`, succeeded on 30 November 2026. Locked dependency installation, syntax checks, 14/14 targeted preview authentication tests, 261/261 full-suite tests (including those 14; zero failures/skips), existing Sites build, independent Worker build and packaged Sites verification all passed. Four moderate dependency warnings remain, consistent with the earlier advisory count; not a clean security audit. No deployment occurred in CI.

Initial hosted login, owner workflow, persistence and closed billing UI are now evidenced below; direct unauthenticated API/asset denial and reviewed-code deployment verification remain outstanding. Secret names, database table presence and active deployment ID have been confirmed; no secret values or user records were read. The latest review fixes are not confirmed deployed. No production deployment or live billing is authorised. Retain the recovery branch.

### Initial independent hosted acceptance — 30 November 2026, 18:42 UTC

Owner-provided screenshots show the independent Worker redirecting a browser to its preview-password gate, successful subsequent sign-in, the Plans screen recognising included builder access and stating paid subscriptions are closed, and a newly created fictional CPD reflection. The same titled reflection, date, content and 15 recorded minutes were subsequently displayed in a separate Safari Private Browsing session at the independent Worker URL. This is strong observed evidence of remote account persistence across browser storage contexts. No credentials or real patient records are included in this evidence.

Both initial critical checks have passed: 261/261 automated tests and independent hosted authentication, owner access and CPD persistence. The hosted acceptance evidence relates to the earlier deployment (with subsequent preview password secret change reported by owner), not the later reviewed code or a verified source-to-deployment mapping. The next release candidate must deploy only to the existing dedicated owner-only preview, retain its separate database and billing hold, and repeat authentication, direct unauthenticated API/asset rejection and persistence checks. Login rate limiting, independent production identity, full account isolation, manual accessibility/device testing, anatomy licensing, independent review and commercial release gates remain open. No commercial launch or migration of existing Sites account records is implied.

### Reviewed independent preview deployed — 30 November 2026, approximately 18:45 UTC

Owner-provided Terminal output confirms a clean checkout of the review branch in Documents/physiosidekick app, application root sidekick/. The repository's historical name evidence-physio-pal does not identify the application being changed: the independent preview is PhysioSidekick, not the legacy Physio Pal application. No legacy application deployment was requested or performed.

Local syntax checks, 261/261 tests (zero failures/skips), Sites build and independent preview build passed. Wrangler 4.169.1 successfully deployed physiosidekick-preview to https://physiosidekick-preview.theconfidentphysio.workers.dev/ with version ID 9f81a31c-a3e7-4107-87b7-a3d307d5527e. The output confirms DB binding physiosidekick-preview-db, ASSETS and both billing readiness flags false. Four moderate dependency warnings remain. Source checkout was reported up to date on the review branch; the Terminal output does not print the exact Git commit SHA. Post-deployment authentication, CPD retrieval and direct unauthenticated route checks remain to be repeated. No commercial launch, production identity migration or deployment of the original Sites app is implied.

## Governance update — 30 November 2026

The standalone [Governance and Data Protection Pack](GOVERNANCE-PACK.md) is adopted as the working internal baseline under the owner's delegated instruction. Separate from Project Sherlock: ROPA, LIA, DPIA, supplier/transfer assessment, retention, security/recovery, rights, complaints, breaches, AI/content/accessibility and subscription gates. ICO trading-name amendment submitted; confirmation pending. Seller personal identity and non-VAT status confirmed; business address confirmed and policy source updated; deployment pending. Open supplier evidence, privacy-complaint exercises, physical devices, independent review, billing and final residual-risk/release approval remain open. No live activation, policy deployment or regulatory approval is claimed.

## Developer audit and verification — 30 November 2026

Source commits `191a849`, `77ca23b` and `52145fe` on `codex/physiosidekick-prototype`. These commits are **not deployed**; live preview remains Sites version 46 (`2d027490761d4fc876e4d96db055bb2ede1bf4e9`).

- **Automated verification:** 247/247 tests passed; `npm run check`, `npm run build` and `npm run verify:deployment` passed. Packaged-Worker checks covered 14 asset/auth routes plus closed billing (503) and unsupported-method rejection (405).
- **Security headers:** added `frame-ancestors 'none'`, one-year HSTS, `X-Frame-Options: DENY`, COOP/CORP `same-origin`, `X-Permitted-Cross-Domain-Policies: none` and a wider Permissions-Policy. Regression tests and packaged-output assertions cover the new headers. This is defensive configuration, not a penetration test.
- **Accessibility:** fixed insufficient contrast in sidebar labels, the active `PREVIEW` badge, `.badge.neutral` and the profile sub-label; enlarged the open-access checkbox and disclosure-summary targets; corrected learning-tab accessible names; added missing section headings where card groups skipped a level. Lighthouse accessibility scored 100 on Overview, Research, Learn, CPD, FCP and Plans. axe-core reported zero violations across 42 route/viewport checks at 320, 768 and 1280 px, including dialogs and learning sub-views, with no document-level horizontal overflow. Keyboard skip-link and Getting Started dialog focus were checked. This is not a full manual WCAG 2.2 AA audit, VoiceOver pass or physical-device result.
- **Research:** exact `PMID 31316228` and `DOI 10.4103/jmu.jmu_109_18` lookups each returned the expected indexed record; a `rotator cuff exercise` keyword search returned 823 indexed results and eight records. Saving persisted after “Account saved”, the library showed the paper after navigation, and the paper page loaded its record links. When Europe PMC timed out, the NCBI backup was used and the UI honestly reported the missing abstract; the abstract loader returned “no indexed English abstract”. No console errors occurred and result/library/paper views had no axe violations.
- **Core workflow:** a saved paper was appraised with the abstract basis and notes, seeded a CPD reflection without invented time, and saved with 25 explicitly entered minutes, its source and linked appraisal. PDF (31,060 bytes, `%PDF`) and Word (11,898 bytes, ZIP) exports downloaded successfully. The Knee OA FCP pack copied into an editable 30-minute session while retaining its source-pack/version status and NICE source map in guidance; no CPD time was added. Owner access showed no checkout controls and the billing-closed notice. No console errors; appraisal, CPD and teaching views had no axe violations.
- **Local preview:** fixed a same-origin rejection that occurred when developers opened `localhost` because the preview server constructed requests with a `127.0.0.1` origin. The preview now preserves the browser-visible host; a regression test covers `localhost`, `127.0.0.1` and a custom port. This was a local-preview defect, not a deployed-Worker finding.
- **Exact-identifier input:** accepts bare PMIDs, `PMID 123`, `PMID: 123`, labelled/bare DOIs and DOI URLs; malformed identifier prefixes now fail visibly instead of being searched as keywords. Regression tests cover accepted and rejected formats.
- **Dependencies:** `npm audit --omit=dev` reports 0 runtime vulnerabilities. Four moderate dev-only findings remain through `drizzle-kit`’s nested `esbuild` dev-server advisory; the suggested forced fix is a breaking `drizzle-kit` downgrade and was not applied. See [dependency-advisories-2026-11-30.md](dependency-advisories-2026-11-30.md).

Remaining external gates are unchanged: physical iPhone/Safari/VoiceOver, independent clinical/content review, licensed comprehensive anatomy, Stripe sandbox and activation approval, supplier/privacy evidence, independent Cloudflare deployment/auth migration, and explicit owner release approval. No paid-sales activation, deployment, customer invitation or regulatory approval occurred in this pass. Detailed evidence and limitations: [audit-2026-11-30.md](audit-2026-11-30.md).

## Completed independently

- Audited record creation/removal and autosaved text throughout research, saved papers, appraisals, teaching, revision and CPD. Queue refusal preserves accepted records. Autosaved text has separate recoverable same-visit drafts, visible status, retry, local text download and explicit discard; stale drafts cannot silently overwrite a newer field.
- Draft recovery covers paper notes/collections, appraisal fields, teaching fields/valid durations, and revision-set titles. Reflection and revision-card forms have separate draft downloads. Open reflection drafts block accidental reflection removal. Invalid teaching durations remain separate unsaved drafts, with restore/validation/export guards.
- Recovery, refresh, import, clear and unload paths recognise unqueued editor drafts. Workspace backup wording distinguishes queued/accepted records from open drafts. Account changes clear private in-memory drafts rather than showing them under another account.
- Help & support is available in the footer and at `/support.html`. Reports can be reviewed, copied/downloaded and sent through a user-controlled email draft to the business account. No email was sent by this pass. No response-time guarantee or final supplier-erasure arrangement is invented.
- Keyboard focus can reach the horizontal Free/+ comparison. Recovery buttons have 44px minimum targets, hidden elements remain hidden, notices wrap long text, and reduced-motion preferences suppress nonessential animation/scrolling.
- Built-Worker checks exercise real packaged root/app/draft/support/manifest assets, expected API/auth/protected-asset failures, security headers, closed billing and rejected unsupported methods, without credentials or production data.
- Live research audit: all 10 scenarios passed; four original-publication records match identifiers/title/authors/year/DOI. See research-audit-2026-11-29.json.
- Source availability: 20 of 21 links reachable. PubMed's help page timed out; retained as connection-unverified, not falsely declared broken or reviewed. The public app's anatomy-coverage resource is now actually checked instead of blindly marked private. See content-link-audit-2026-11-29.json.
- RIS interoperability: four exported audited publications parsed with independent rispy 0.10.0, preserving title, ordered authors, PMID and DOI. This is not a Zotero/EndNote application-import claim. See ris-interop-2026-11-29.json.
- Anatomy inventory regenerated: 242 skeletal entries (50 draft references, 192 absent) and 177 muscle groups (46 draft references, 131 absent); no independently reviewed records. This documents the gap rather than filling it with unverified material. See anatomy-selection-inventory-2026-11-29.json/csv.

At the 29 November release, all 232 automated tests, syntax checks, production build and built-Worker deployment checks passed. Git whitespace checks passed. Publication is confirmed separately by Sites.

## Developer browser observations

Cloud Chromium on local preview, fictional account only:

- Teaching title saved, blank duration retained after leaving/reopening, saved duration restored explicitly, Word export reached an actual Save file link with focus on that link.
- All eight main navigation destinations rendered headings with no duplicate IDs or document-wide horizontal overflow at the inspected desktop size. Visible form/control names were checked; the open-access checkbox has a native wrapping label.
- Support page and email-draft destination render correctly. No message was sent.

These observations do not establish physical iPhone/Mac, Safari, large-text-at-every-width or VoiceOver compliance. Rejected-save behaviour is verified by actual application DOM/event tests and independent draft-unit tests, not claimed as a browser network-outage test.

## Remaining gates requiring external access, evidence or decisions

| Gate | What remains | Why this pass cannot close it |
| --- | --- | --- |
| Stripe | Isolated sandbox Checkout/renewal/failure/cancellation/price-switch/refund/dispute tests; verify real server-key permissions and webhook signature; final activation | Only live connector exposed; cloud verification blocked. No real-money substitute; sales remain disabled and existing live webhook paused. |
| Physical devices | Same-account iPhone/Mac persistence, actual Safari/VoiceOver/reflow/export/recovery scenarios | Must be observed on the intended devices. Andrew's earlier VoiceOver working-as-intended observation remains recorded separately. |
| Independent content review | Five student units, six FCP packs, anatomical notes | No named independent reviewer has supplied version/scope/date/corrections. Draft labels remain. |
| Full anatomy | Licensed comprehensive atlas, named side/head coverage, useful reference records and integrated mobile review | Existing grouped assets and partial references do not meet the fixed V1 commitment. BioDigital offer/licensing decision remains external; anatomy stays parked. |
| Operator/public launch | Current prototype notices/terms, selected launch refund policy, support targets, retention procedures and verified rights-request inbox are implemented. Seller and address confirmed; policy deployment, ICO status and per-Site backup/log and business-email contract facts remain open. | See BUSINESS-AND-PRIVACY.md for completed arrangements and exact remaining dependencies. No paid-launch or full legal-certification claim. |
| Reference-manager/device import | Actual Zotero/EndNote application import and iPhone download/open | Independent RIS parsing passed; application/device evidence is separate. |
| Distribution and branding | Any paid name/licence clearance; Apple signing/TestFlight/App Store route if selected | Requires owner/vendor/Apple action and physical-device evidence. Current app is a web app. |

No new invitations, customer charges, purchases, supplier contracts or patient-use approval occurred. No further optional feature expansion is treated as a substitute for these gates.


## Publication confirmation

Sites version 45 succeeded on 29 November 2026 at 23:26 UTC. Source: b4b5e395d535b5182f7f983ba0a59ae6dddfc406. Deployment: appgdep_6b0cb4abb978819192680938d2d36a90. Runtime revision 6; paid sales remain off. GitHub implementation commit: deffdb1dd59eecff176c2022638187c36c644c3a.


## Publication confirmation

Sites version 46 succeeded on 29 November 2026 at 23:43 UTC, source 2d027490761d4fc876e4d96db055bb2ede1bf4e9, deployment appgdep_6b0cb895d72081918ddc69fe466ee14b, runtime revision 6. Production database overview confirms privacy_requests alongside the existing three tables. Public notices returned 200 and anonymous privacy request/admin endpoints returned 401. No production request or personal-data row was created/read/deleted for testing. Paid sales remain off.

## V1 continuation — 30 November 2026

See v1-completion-2026-11-30.md for CPD review-date removal, direct due/future/undated views, reflection retraction warnings, new regression tests, focused helper checks and remaining build/device/anatomy/content gates. Source committed; full suite and deployment not verified. No fixed V1 acceptance criterion has been silently reduced.
