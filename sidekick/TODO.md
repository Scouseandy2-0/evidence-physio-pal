# Current work order — 4 December 2026

Use [the consolidated current to-do list](docs/CURRENT-TODO-2026-12-04.md). Owner
passkey sign-in, privately saved recovery and server cleanup are COMPLETE. The
optional owner overlay is live; passkey-only activation remains a separate choice.
Default source/KDF promotion stays blocked. Do not resume the older scrypt
integration instructions or repeat completed device/clinical/export/Stripe/restore
QA below merely because historical boxes are unchecked. Anatomy paused, live
billing off, Cloudflare Free. Historical checkpoints follow.

Latest autonomous batch — 3 December: signed-in research quotas and privacy-safe outage signals are implemented in source. 172 relevant Node tests, 11 actual-package checks and 11 new hosted quota/runtime checks pass. The new temporary QA trigger was removed, saved and verified absent. Hosted scrypt support is established; integration/HTTP capacity remains open. See [research hardening](docs/RESEARCH-HARDENING-2026-12-03.md). Existing preview/owner records, Free downgrade rule, disabled billing and paused anatomy are unchanged.

Current work order — 3 December 2026: [remaining non-anatomy work](docs/NON-ANATOMY-NEXT-STEPS-2026-12-03.md). Hosted sign-in QA passed 18/18 and its temporary cron is removed. Existing preview/owner records stay untouched; anatomy is paused and live billing stays off. Older unchecked items below may already be closed by the current handover; do not repeat completed QA.

> **Current non-anatomy completion pass, 2 December 2026:** [status, evidence and remaining gates](docs/NON-ANATOMY-STATUS.md). Anatomy integration is paused by owner direction. The workflow-checks candidate is tested but not yet deployed; connected Chrome verification of the existing preview is recorded separately.

> **Evening checkpoint, 2 December 2026:** see [current autonomous handover](docs/autonomous-2026-12-02.md). Anatomy visibility/revision, recovery usability and privacy source changes are deployed from source 8d675a2 as Worker version 7b370646-4a95-4650-bccd-bc1fe21a69d1, evidenced by the Mac runner; 338 Node tests and 19 public security checks pass. Authenticated/device acceptance remains open. New 4.0 candidate QC found an ethmoid zero-area face; existing runtime geometry remains unchanged. Older branch/version/count statements below are historical.

# PhysioSidekick — Version 1 to-do list

Updated 2 December 2026. Latest continuation and next actions: [docs/continuation-2026-12-02.md](docs/continuation-2026-12-02.md). Current independent completion status: [docs/COMPLETION-STATUS.md](docs/COMPLETION-STATUS.md). Historical checkpoints below are retained; their older open/missing-secret wording is superseded by the current status. Finish the defined product before adding more major features. V1-COMPLETION.md remains the scope authority; this file gives the practical work order. A test pass, a prepared draft and a clinical/device approval are different states.

## Launch timing — owner decision, 30 November 2026

- Commercial/public launch: May 2027 at the earliest; exact date to be agreed. No deadline-driven reduction of the fixed V1 scope.
- December–February: complete core workflows, resolve comprehensive commercially licensed atlas and independent content/device checks. March audit and April remediation/beta are proposed planning windows, dependent on completion.
- Complete the independent Astra audit, remediate critical/high-risk findings, verify recovery/portability, privacy/supplier and Stripe sandbox gates, and obtain explicit owner release approval before charging or wider launch.
- Maintain the current prototype restrictions and paid-sales hold. Review readiness before any change; postpone beyond May if necessary. No new external commitments implied.

## Native sign-in fix deployment — 2 December 2026

- [x] Reproduce the actual browser form failure and correct auth-page referrer policy without accepting null/cross-origin requests.
- [x] Pass 319/319 Node tests, six real native-form Chromium checks and both build/package checks.
- [x] Deploy source `1c1e0fc` as `e4c4afc8-b4b3-45d3-a410-c60c31c459f1`; independently confirm 100% traffic and public checks 16/16 on recheck.
- [ ] Reload the Safari sign-in page, verify actual owner login and existing records. No further deployment command is needed for this fix. See [hotfix evidence](docs/login-origin-fix-2026-12-02.md).

## Protected preview deployment — 2 December 2026

- [x] MacBook runner passed 318/318 Node tests, dependency audit, syntax, both builds and both packaged checks.
- [x] Privately export and locally restore-check D1 before/after migration; owner workspace hash/revision preserved.
- [x] Apply `0004_owner_guards.sql`; independently confirm both triggers and the migration record remotely.
- [x] Deploy source `85ea8f9` as `61b91dfc-05bd-40f7-a07f-a28009bf3d87`; independently confirm 100% traffic and public hosted checks 16/16.
- [ ] Authorised in-app acceptance of release label, existing records, reload/save and reviewer/device workflows. See [deployment evidence](docs/deployment-2026-12-02.md).

## Account and preview checkpoint — 1 December 2026

- [x] Implement invite-only individual accounts behind the existing preview gate: owner/reviewer roles, PBKDF2 password hashes, hashed 7-day sessions, owner disable/re-enable, account-scoped export and in-app account closure.
- [x] Add `ACCOUNT_MODE=multi|single`; keep `single` as the tested rollback to the fixed preview owner.
- [x] Export a pre-migration D1 backup, apply `0003_accounts.sql` to the preview database only, and preserve the existing `preview-owner` workspace at revision 8.
- [x] Deploy multi mode as version `633f47f3-0cd2-40a6-8273-a9bdf9d7ef08`; the hosted 18-check account flow passes.
- [x] Deploy follow-up version `1a87c61a-b07b-4ec9-9afb-a8fdd8abeba2` (source `781a33f`) with the disabled-owner removal guard; public 16/16 passes.
- [x] Confirm 302 automated tests, syntax, production and preview builds and packaged deployment checks pass.
- [ ] Obtain independent security/penetration review of account, session, invite and deletion handling before any wider use.
- [ ] Add email verification/password reset and MFA only if the preview moves beyond known invited reviewers; not required for the current private stage.
- [ ] Keep public registration, Cloudflare Access/custom domain changes and paid launch closed until separately approved.

## Security review checkpoint — 2 December 2026

- [x] Document preview access, session, account, request-integrity, header, rate-limit, data, deployment and supply-chain controls and residual risks in [docs/security-review-2026-12-02.md](docs/security-review-2026-12-02.md).
- [x] Add noindex/no-referrer headers to public branding assets, anonymise used-invite creator linkage on account deletion, and add gate-bypass, cookie-flag and public-asset regression tests.
- [x] Confirm 302 automated tests, syntax, production and preview builds, packaged deployment checks, hosted account 18/18, preview-logout 3/3 and public security 16/16.
- [ ] Commission an independent penetration test and Cloudflare configuration review before wider use.
- [ ] Add Cloudflare Access/custom domain, MFA, email verification/recovery, provider log/backup evidence, monitoring/alerting and a restore drill before any paid or public launch.

## Stripe sandbox preparation — 2 December 2026

- [x] Add a local mock Stripe HTTP contract suite that runs the real Node SDK without external requests: Checkout request shape, idempotency, price/customer pinning, portal, signed webhooks, duplicates, live-mode rejection, account/catalog mismatch, subscription volume and closed sales.
- [x] Add a read-only `npm run verify:stripe` verifier and tests. It refuses live/publishable keys before network access, checks the test-mode account, GBP catalog, portal and optional webhook endpoint, and creates no customers, sessions, subscriptions or charges.
- [x] Document the safe sandbox procedure, matrix, evidence template, activation gate and rollback in [docs/stripe-sandbox-runbook.md](docs/stripe-sandbox-runbook.md); git-ignore `.dev.vars`.
- [ ] Obtain isolated test-mode credentials, catalog, portal, webhook endpoint/signing secret and Stripe CLI/dashboard access; run the real sandbox matrix and retain private evidence.
- [ ] Keep the webhook paused and paid sales off until real sandbox evidence, merchant/tax/support checks and explicit owner approval are complete.

## Anatomy review and licensing checkpoint — 2 December 2026

- [x] Generate a blank 419-row independent review workbook and manifest from the pinned selection inventory with `npm run review:anatomy`; no reviewer, decision or date is pre-filled.
- [x] Generate a blank independent content review workbook and manifest for the six FCP packs and five student units with `npm run review:content`; no reviewer, decision or date is pre-filled.
- [x] Document V1-A coverage/reference/API/mobile/rights/privacy/cost requirements, supplier questions, candidate status and decision rules in [docs/anatomy-licensing-requirements.md](docs/anatomy-licensing-requirements.md).
- [ ] Secure named independent anatomical and clinical/content reviewer(s), complete the workbook rows, recheck corrections and record scope/date/limits.
- [x] Verify the official BodyParts3D 4.0 licence as CC BY 4.0 and audit both archives: PART-OF 1,258 meshes / 237/242 skeletal / 2/167 muscle IDs; IS-A 2,234 meshes / 239/242 skeletal / 7/167 muscle IDs (muscle counts only for source IDs with an FMA code).
- [x] Correct the muscle coverage inference using official compound-to-element mappings and the actual IS-A archive: 336/428 constituent IDs and 136/177 groups fully mapped; five partial, 36 unmapped. Per-file hashes and basic geometry QC recorded; no existing asset replaced.
- [ ] Evaluate the mapped CC BY 4.0 bones/muscles with a shared transform and optimisation, resolve missing mappings/coverage and obtain independent anatomical review. Do not relabel existing 3.0 assets.
- [ ] Follow up BioDigital, VOKA, Primal Pictures, Plasticboy and Zygote; obtain written coverage inventory, technical demo, commercial/embedding terms, privacy/security answers and a quote.
- [ ] Do not purchase, import unlicensed content or claim comprehensive coverage until a compliant licence and independent review are evidenced.
- [ ] Keep the current partial model and its limitations/attribution visible until V1-A coverage, references, device performance and review pass.

## Governance checkpoint — 30 November 2026

- [x] Standalone [PhysioSidekick governance pack](docs/GOVERNANCE-PACK.md) drafted and committed; keep separate from Project Sherlock.
- [x] ICO trading-name amendment submitted, retaining Project Sherlock and adding PhysioSidekick.
- [x] Confirm authorised business address (same as Project Sherlock) and PhysioSidekick contact mailbox; update privacy/terms/cancellation source and separate GitHub/Cloudflare supplier record.
- [ ] Verify ICO confirmation and registration reference/status privately; verify live deployment of revised notices.
- [ ] Close G03–G10 in governance pack with actual supplier, retention, complaints, security, content/device, sandbox and release evidence. Update public notices and verify deployed versions before wider/paid launch. No automatic go-live.

## Developer audit pass — 30 November 2026

- [x] Re-audit research, exact identifier handling, saving, library persistence and paper details against live Europe PMC/PubMed responses. Fixed `PMID 123` input handling and a local-preview `localhost`/`127.0.0.1` origin mismatch; added regression tests.
- [x] Harden Worker security headers (framing, HSTS, COOP/CORP, cross-domain policy, permissions) with unit and packaged-output checks.
- [x] Fix WCAG contrast, target-size, accessible-name and heading-order defects found by Lighthouse/axe. Re-audit 42 route/viewport combinations with zero axe violations and no 320px document overflow.
- [x] Confirm 247 automated tests, syntax checks, production build and packaged-Worker deployment checks pass.
- [x] Correct root repository README and stale font/billing statements in the app README.
- [ ] Publish the audit-pass commits through the approved Sites deployment route; confirm the deployed source and headers. Deployment is not available in this session.
- [ ] Complete physical iPhone/Safari/VoiceOver, manual WCAG 2.2 AA, independent content/clinical, anatomy licensing, Stripe sandbox, supplier/privacy and owner release gates.

## Saved checkpoint

- GitHub repository: Scouseandy2-0/evidence-physio-pal; development branch: codex/physiosidekick-prototype; app source: sidekick/; draft PR #3. The original Lovable app remains separate.
- Latest confirmed published application source: 2d027490761d4fc876e4d96db055bb2ede1bf4e9 (version 46, privacy-business); deployment confirmed succeeded on 29 November. Public link browsing was enabled by Andrew for a friend without ChatGPT; account records still require identity. The next reading-reliability candidate is not live until publication is confirmed.
- Last confirmed published changes: protected invalid/malformed cache recovery, retained source warnings, local date defaults, pagination retries/Stop search, focus/reflow and dated backups. The review-date-link iPhone retest remains open.
- Latest developer baseline: 247 automated tests passed; syntax checks, production build and packaged-Worker deployment checks passed. Automated accessibility checks found no axe violations across 42 audited route/viewport checks; Lighthouse accessibility scored 100 on the main routes. Live exact-PMID/DOI search, save, library persistence and paper detail were exercised against Europe PMC/PubMed. Actual iPhone/Mac/VoiceOver, independent content review and full WCAG audit gates remain separate. Latest commits are not deployed.
- Binary skeleton/muscle assets are included with source attribution/licences; checksum-verified pinned download scripts remain available for restoration. Generated bundles, dependency directories, credentials, local databases and user files are not source-control backups.
- BioDigital integration enquiry sent with Andrew’s authorisation. Reply/quote/demo pending; no paid licence or purchase agreed.

## Confirmed on Andrew’s actual iPhone

- [x] Create/display the “Hello” reflection with Account saved acknowledgement and 15 recorded minutes.
- [x] Download two valid CPD PDFs retaining the correct reflection and separate export timestamps.
- [x] Download a valid editable Word portfolio.
- [x] Open that Word export in Pages with title, headings, text and footer displayed correctly.

Evidence and boundaries: docs/device-evidence.md. These checks do not establish reload/Mac sync, every export variation or a fix for the earlier iPhone research/anatomy reports.

## Priority 1 — close the reported device issues

- [ ] **Retest review-date linking on iPhone.** CPD → Set review date → choose “Hello” → choose a date → Save review date → wait for Account saved. Confirm the updated reflection is visible and survives reload. Tomorrow belongs under Future review dates; it must not be expected in Due today or earlier. Check date fields fit in portrait/landscape. Owner: builder fixes; Andrew supplies actual-phone observations.
- [ ] **Resolve hosted iPhone research failures.** Test a topic, an exact PMID/DOI, source links, original abstract, paging and retry after a failed/slow request. Check current hosted logs if it fails. Record the actual release and result; local live-source tests cannot close this issue. Owner: builder plus real-device evidence.
- [ ] **Verify persistence and iPhone-to-Mac saving.** Reload the same account on iPhone, then open/refresh that account on Mac and confirm the same fictional reflection and date. Record a separate-account isolation check in a designated test setup. Owner: builder preparation; actual-device session needed.
- [ ] **Check the new learning exports on iPhone.** Appraisal, teaching plan and revision set: PDF and Word generation/download/opening. Confirm source links, reading basis and draft/retraction labels are retained. Test a filtered multi-reflection CPD portfolio with linked appraisal; excluded records must stay out. Owner: builder fixes; real-device observations needed.

## Priority 2 — complete the anatomy requirement

- [ ] **Evaluate BioDigital’s written offer and demonstration.** Require paid-app embedding/content rights, startup cost/minimums/usage charges, selectable structure inventory, immediate origins/insertions/actions/innervation and bone details, selection APIs/custom panel, mobile performance, branding/offline/export restrictions. Do not buy or accept a contract merely to continue a prototype. Owner: builder assessment; vendor response and any eventual purchasing decision required.
- [ ] **Choose a properly licensed full-atlas route.** If the offer is unsuitable, document an audited alternative and its real effort/cost. Do not treat a personal anatomy-app subscription as an embedding licence or a mixed-licence download as blanket commercial permission.
- [ ] **Audit named coverage and map each structure.** Include sides, muscle heads/parts and bone landmarks/attachments. Every selectable muscle/bone needs appropriate source-linked information; missing records remain visible. The current 177 grouped muscle entries and 46 populated references do not meet this requirement.
- [ ] **Integrate and test the model/inspector together on iPhone.** Tap or dropdown selection must show the same useful details beside/over the model without scrolling away. Check loading, rotation, orientation, isolate/reset, memory, portrait/landscape and background/return behaviour.
- [ ] **Record independent anatomical review.** Named reviewer, exact version/scope, corrections and unresolved omissions. No “complete atlas” or accuracy approval until evidenced. Owner: qualified reviewer; builder implements corrections.

## Priority 3 — finish supplied learning content

- [ ] **Review five student units and all 25 starter questions.** Verify each explanation against its cited source/location/current version, amend unclear examples and record reviewer/version/date. Quantity alone is insufficient.
- [ ] **Review all six FCP packs.** Knee OA, low back pain, shoulder pain, possible inflammatory presentations, uncertainty/masqueraders, and safety-netting/referral communication. Confirm source currency/local-pathway boundaries, fictional cases, facilitator notes and takeaways. Keep clinical-review-pending labels until review is recorded; do not charge for an unreviewed curriculum.
- [x] **Check appraisal-to-CPD and teaching/revision reuse end to end in the developer setup.** Preserve original references, user-declared reading basis, uncertainty, snapshot version and personal notes. Check that planned teaching time and recall ratings never become automatic completed CPD or competence claims.

Review register: docs/content-review-register.md. A developer source check is not an independent clinical approval.

## Priority 4 — finish reliability, accessibility and support

- [ ] **Run account recovery scenarios on actual devices.** Interrupted save, two-device conflict, corrected backup, invalid-file rejection, discard-to-account and confirmed clear. Use a disposable test workspace and retain backups; do not clear Andrew’s real portfolio for testing.
- [ ] **Complete accessibility/mobile checks.** VoiceOver, keyboard, focus order/restoration, largest reading size, zoom/reflow, portrait/landscape, sticky navigation, modal/date-picker behaviour and safe areas. Record observed failures by device/release and retest fixes.
- [ ] **Broaden publication/reference verification.** Current four-record audit and 10 live scenarios passed; keep checking provider changes, missing abstracts, retractions, group authors and actual RIS import into a reference manager. Exact identifiers must never silently resolve to a different paper.
- [x] **Check a clean source-restoration build.** Restore pinned/licensed assets, install locked dependencies, run syntax/tests/build and smoke key routes. Preserve source/provenance and verify the intended deployed version; never equate pending publication with success.
- [ ] **Finish practical data/privacy arrangements.** Confirm responsible identity/contact, suppliers/logs, retention, recovery and full account-erasure route. Clearing active learning records is not full platform/log/backup erasure. Owner/business decisions and supplier facts cannot be invented.
- [ ] **Establish a real support route and final product documents.** Confirm where reports go, response expectations and what is retained; finalise privacy/terms/educational boundaries for the intended audience. Current reports are prepared locally and are not automatically submitted.

## Priority 5 — release decisions

- [ ] **Clear the working name and commercial content licences** before investing in public branding/paid launch. Owner chooses any paid professional checks or licence commitment.
- [ ] **Decide free/paid scope and running costs.** If launching paid tiers, implement/test billing, cancellation/refund, access changes and effects on saved learning records before taking payments. Pricing remains undecided.
- [ ] **Review every V1 acceptance row with evidence.** Close defects, incomplete content and review gaps before inviting people to judge the whole product. Focused expert review of finished material can happen earlier.
- [ ] **Choose distribution once the web workflows are stable.** Home Screen web app first. An App Store release separately needs Apple enrolment/signing, native/wrapper packaging, physical-device/TestFlight testing and submission materials. The current website is not an App Store app.

## Operating rules for the next work session

1. Start with Priority 1 and the latest actual-device evidence; fix reported defects before another round of optional features.
2. Keep publication and GitHub branch state explicit. Save source, tests, licence/provenance and work notes together.
3. Do not mark an item complete from a promise, a screenshot of an unrelated feature or a test count. Link the actual evidence and version.
4. Keep the broader all-in-one career vision, but park extra major features until the fixed V1 is complete.

## Builder pass — 28 November 2026

1. [x] Restore a clean checkout from saved source, install locked dependencies, verify the pinned anatomy assets, and run syntax/tests/build. Baseline 151 passed before edits; 154 passed after this pass.
2. [x] Keep an invalid pending cache available for recovery export while showing valid account records. Add a direct recovery-options action. Regression covers correction/import and unchanged account data.
3. [x] Restore keyboard-visible search focus and 16px research filter selects. Browser computed styles verified on home/research. Full VoiceOver, large-text and actual-iPhone checks remain open.
4. [x] Audit the 20 unique supplied student/FCP source URLs: 18 reachable, one PubMed guide timeout, one private app coverage resource. This is availability/redirect evidence, not independent clinical approval. Re-run with npm run audit:content-links.
5. [x] Check the connected appraisal/reflection/teaching/revision/export path. Preserve saved retraction warnings after library-paper removal, including older-tab account saves; verify reading basis, reference links, unchanged learning snapshots and user-recorded CPD time.

Evidence: docs/readiness-pass-2026-11-28.md and docs/content-link-audit-2026-11-28.json. Candidate app release: 2026-11-28-readiness-recovery; publication outcome must be read from Sites, not inferred from this checklist. The last confirmed published source above remains the reference until this candidate succeeds.

Next work still requires actual-device evidence for reported iPhone faults, anatomical/clinical review and a licensed full-atlas decision. BioDigital inbox check found no response on 28 November; no purchase or contract has been made.

## Next-ten pass — 28 November 2026

1. [x] Protect recovered invalid device copies from unrelated edits until explicit recovery.
2. [x] Keep malformed device-cache text exportable rather than silently treating it as absent.
3. [x] Preserve paper retraction flags in both conflict-merge directions.
4. [x] Carry newly observed PubMed warnings into linked appraisals, teaching and revision references.
5. [x] Default new reflection dates to the device calendar day.
6. [x] Retry a failed results page with its original cursor/filters while keeping earlier results.
7. [x] Add Stop search, cancellation announcements and late-response protection.
8. [x] Restore dialog focus to its opener or the workspace fallback.
9. [x] Fix enlarged research-filter layout; check 320px Chromium reflow across core screens.
10. [x] Give normal/recovery backups distinct timestamped filenames matching export metadata.

Detailed evidence and limits: docs/readiness-ten-2026-11-28.md. Full suite: 160 passing; live research audit: 10 scenarios passing. Candidate release: 2026-11-28-recovery-search-mobile. Publication outcome must be confirmed separately. All actual-iPhone and independent-review gates above remain open.

## Integrated owner-review pass — 28 November 2026

- [x] Complete a developer primary-source pass across all five student units/25 questions and all six FCP drafts. Version 2026-11-28.1 retains independent-review-pending labels; six packs now contain 18 structured discussion self-checks.
- [x] Audit every imported anatomical selection by source identity, reference fields, explicit omissions and review state; provide CSV export. This audits current assets, not full-body completeness.
- [x] Require explicitly entered time for every new reflection; keep existing records unchanged.
- [x] Retain source warnings in reflection metadata/exports after both linked paper and appraisal removal, including older-tab saves.
- [x] Add one Review this version journey and consolidated downloadable owner notes, with same-page navigation and visit-lifetime text retention.
- [x] Remove external font requests, verify native-font layout and update data/support facts.
- [x] Verify connected paper/appraisal/reflection/save/reload/Word and teaching-copy/Word journeys in the local rendered app; check anatomy inspector/software fallback and narrow enlarged review layout.
- [x] Prepare one-pass review guide and evidence/state matrix: docs/PRIVATE-REVIEW-GUIDE.md, docs/OWNER-REVIEW-READINESS.md and docs/DATA-AND-SUPPORT.md.

Candidate release: 2026-11-28-owner-review; publication outcome must be read separately. 165 tests pass. Actual iPhone/Mac/VoiceOver, independent content approval, full licensed anatomy and final public-launch data/support arrangements remain open. Review the integrated build when wanted; no per-change check is requested.

## Non-anatomy reliability pass — 28 November 2026

Andrew asked to park anatomy and get the rest right. The comprehensive V1-A atlas commitment remains open, not removed or counted as complete.

- [x] Add an explicit browser-tab trial for friends without ChatGPT: local save/reload, backup import/export and confirmed clearing; no automatic account upload/merge.
- [x] Make public publication lookup usable without account sign-in while preserving private-workspace identity checks, origin/input validation and an isolate-local anonymous request budget.
- [x] Protect an unfinished reflection against replacement by an appraisal’s reflection action.
- [x] Retain recorded study design, original PubMed link and source warnings consistently in portfolio HTML; show retained reflection warnings directly in all portfolio formats.
- [x] Remove hardcoded Andrew/private profile wording from anonymous screens and distinguish trial versus account saving/privacy/report text.
- [x] Fix populated CPD card overflow at 320px with 20px text. Developer Chromium recheck: document client/scroll width 305/305; review-date dialog 260/260. No real Safari/VoiceOver claim.
- [x] Run 175 automated tests and 10 live publication-audit scenarios, plus rendered trial save/reload/Word, real PMID/original-abstract lookup, draft-protection, teaching-copy/Word and review-date checks.

Evidence: docs/workspace-polish-2026-11-28.md. Remaining non-anatomy gates: actual iPhone/Mac persistence and exports, VoiceOver, independent clinical/content review, reference-manager RIS import, final operator/support and supplier retention/erasure arrangements. These require evidence or decisions that developer tests cannot supply.

## Reported iPhone VoiceOver paper-title issue — 28 November 2026

- [x] Record Andrew’s specific passing text/control/three-finger scroll observations separately from the paper-title defect.
- [x] Reproduce and remove coordinate-based dialog dismissal; return focus to the activated paper button; verify Enter/Space/Close/Escape and full test suite/build.
- [ ] Retest double-tapped paper-title opening and closing on Andrew’s actual iPhone with VoiceOver. Candidate 2026-11-28-dialog-accessibility remains unconfirmed on the device. See docs/voiceover-paper-dialog-2026-11-28.md.

## Paper pages after failed iPhone retest — 28 November 2026

- [x] Reopen the title-opening issue: Andrew observed only one success across five paper attempts after the dialog correction.
- [x] Replace paper popups with native full-page record links and explicit result/library return; keep result filters/position/focus, exact-PMID reload and retry states.
- [x] Verify five distinct records by keyboard and pointer in Chromium; fix multiline title tap gaps. Full suite now 179 passing.
- [ ] Actual iPhone VoiceOver retest across several records, scrolling and return. External PubMed scrolling remains unverified separately. Evidence: docs/paper-pages-2026-11-28.md.

## Paper entry reading order — 28 November 2026

- [x] Record Andrew’s confirmed PubMed scrolling and paragraph-navigation observations.
- [x] Move Back to research results below the paper rather than before its heading; use layout-frame heading focus with stale-navigation/user-focus guards.
- [x] Verify loaded/loading/retry behaviour and return navigation in developer checks. Browser focused paper-heading and placed the return link after the article. Full suite remains 179 passing.
- [ ] Actual iPhone VoiceOver check still open. Andrew’s latest description may refer to focus on the return link rather than actual route navigation; neither interpretation is treated as proven. Candidate: 2026-11-28-paper-entry.

## Continue reliability work — 28 November 2026, afternoon

- [x] Confirm version 36 published with paper heading first and return navigation after the article; actual iPhone result remains unverified.
- [x] Put a short VoiceOver guide inside Reading & iPhone setup, including select/activate, paragraph/item navigation, three-finger scrolling and external-site boundaries.
- [x] Display the active app release in the footer to distinguish an old open tab from the latest code.
- [x] Add a bounded in-memory navigation trail to locally prepared reports, excluding queries, URLs, paper identifiers/titles, account identity and notes. Validate context again at report generation.
- [x] Distinguish browsing without saving from trial and account modes in reports.
- [x] Check real rendered guide and title→paper→return→report sequence. No automatic transmission occurs. Software suite now 183 passing.
- [ ] Actual iPhone VoiceOver reliability remains open. A report captured after a failure may help distinguish activation of the return control from a route change without it; the current checks do not prove the root cause or a device fix.

Candidate release: 2026-11-28-navigation-help. Deployment outcome must be confirmed separately. Anatomy remains parked.

- [x] Add Andrew’s iPhone sideways-Learn-tabs tip to Reading & iPhone setup, including Anatomy/Research sources and distinguishing normal swipes from VoiceOver gestures. Release 2026-11-28-navigation-help.1.

## Next-five reliability pass — 28 November 2026

Andrew explicitly authorised the next five recommendations. Anatomy remains parked.

1. [x] Make horizontally hidden Learn tabs discoverable with overflow-only hints and Earlier/More controls; keep the selected tab visible without scrolling the document. Disconnect resize/scroll handlers when leaving.
2. [x] Update original-abstract loading, error, provenance and source-warning state inside the existing paper page. Preserve surrounding heading/source links and announce status.
3. [x] Save/remove a paper by updating the existing control and library count, keeping the record and focus intact. Preserve confirmation before removing notes/collection.
4. [x] Attempt already queued saves on page-hidden/pagehide, preserving pending recovery data until a verified acknowledgement. No claim that browsers guarantee background completion; no submission of unqueued forms.
5. [x] Keep unfinished report fields in memory across close/reopen during the current workspace visit. No automatic upload; reload or workspace reset clears the draft.

193 tests and syntax/build checks pass. Rendered large-text 320px tabs, live original-abstract retrieval, stable Save control and report retention passed developer checks. See docs/next-five-reliability-2026-11-28.md. Actual iPhone paper-opening reliability remains open; independent content and physical-device checks are not closed. Candidate release: 2026-11-28-reading-reliability. Publication must be confirmed separately.

## Current VoiceOver status — owner retest, 28 November 2026

- [x] Record Andrew’s latest report that iPhone VoiceOver “seems to be working as intended”. Treat the previously reported paper-entry issue as apparently resolved in current use; monitor and reopen if it recurs. This supersedes earlier historical open-status notes, without inventing a test count or device release confirmation.
- [ ] Complete the broader accessibility/device scenarios separately. This observation does not close every screen, export, recovery or cross-device requirement. Evidence and boundaries: docs/device-evidence.md.

## Next-five draft-protection pass — 28 November 2026

1. [x] Preserve the current page when using Skip to workspace.
2. [x] Confirm discarding changed reflection/revision drafts; retain reflection change-only selections during same-visit navigation.
3. [x] Keep reflection drafts and previous records when queueing is refused.
4. [x] Keep revision-card drafts and previous records when queueing is refused, including edits and retry without duplicates.
5. [x] Align revision Markdown export and card/set removal with dirty-draft protection.

198 tests and syntax/build/diff checks pass. Rendered Chromium confirmation, retained text/focus, export guard and skip-link checks passed. Evidence: docs/next-five-draft-protection-2026-11-28.md. Candidate release 2026-11-28-draft-protection; deployment outcome must be confirmed separately. Anatomy remains parked.

Publication confirmed: version 40, source 6bab5cf6f7ecc4c531f602479eef5ef9f889a04f, deployment appgdep_6b0b076078b8819197d75e9ef34264d3 succeeded on 28 November 2026.

## PhysioSidekick+ — 28 November 2026

- [x] Build Free/+ comparison, quotas, contextual upgrades and the signed-in no-card 14-day trial.
- [x] Enforce quotas and premium anatomy/learning access on the server; preserve existing records/exports after downgrade.
- [x] Add disabled-by-default Checkout/portal and signed subscription/risk webhook adapter with Stripe SDK 23.2.0.
- [x] Pass 209 automated tests and syntax/build checks; do not claim fresh rendered or physical-iPhone verification.
- [ ] Connect the Stripe account for theconfidentphysio@gmail.com, run/accept the requested connector integration plan, review against it, then configure isolated sandbox credentials/catalog/webhook and test end to end.
- [ ] Confirm merchant/support/refund/tax setup before enabling real subscriptions. Current production runtime keeps PLUS_BILLING_ENABLED=false.

Implementation, boundaries and activation details: docs/PHYSIOSIDEKICK-PLUS.md. Anatomy content and independent-review gates remain open.

PhysioSidekick+ publication confirmed: version 41, source 34a6b05fdc002acb176f8539ca72e1c014c73fb4, deployment appgdep_6b0b0e5e066c81918524c316a334fb04 succeeded, runtime revision 1. Paid billing disabled.

## Stripe connection/review update — 28 November 2026

- [x] Verify the PhysioSidekick+ account for theconfidentphysio@gmail.com; charges/payouts ready, no current requirements returned.
- [x] Create a customer portal with invoice history, payment updates and cancellation at paid-period end.
- [x] Generate the requested Stripe integration-planner draft and review existing adapter against its guidance.
- [ ] Confirm whether the merchant collects VAT/sales tax/GST before creating product/prices or accepting the tax branch of the guide. The Stripe product tool requires this answer; missing registrations alone do not answer it.
- [ ] Finalize the plan, add flexible billing explicitly, configure catalog/recovery, supply secure runtime credentials and complete isolated sandbox end-to-end checks before live activation.

Evidence: docs/stripe-review-2026-11-28.md. No live customer charges or app payment activation occurred.

## Stripe continuation — 29 November 2026

- [x] Record merchant not VAT registered and accepted Stripe integration plan; reverify created GBP monthly/annual prices and portal.
- [x] Pin billing to the PhysioSidekick account/mode, explicitly use flexible billing, prevent duplicate trial/retry subscriptions and keep cancellation/events available when new sales close.
- [x] Configure non-secret runtime catalog/account IDs while retaining paid-sales/merchant-ready flags false.
- [x] Pause the unfinished live webhook until server credentials are installed.
- [x] Pass 214 tests, syntax/build and diff checks.
- [ ] Securely configure the restricted server API key and existing endpoint signing secret, connect an isolated sandbox and complete real end-to-end billing tests.
- [ ] Verify retry/email recovery, final merchant/support/privacy/refund setup, then enable webhook/paid sales.

Current evidence superseding earlier Stripe-pending notes: docs/stripe-billing-2026-11-29.md. Candidate release 2026-11-29-billing-reliability; publication must be confirmed separately.

Publication confirmed: version 42, source 3fd096159138a61995e0bdc0064ba51f00af4b36, deployment appgdep_6b0ca7da79f88191bdd60f7cfcd3c6c1 succeeded with runtime revision 2. Paid sales remain disabled; live webhook paused pending credentials/testing.

## Next-five record-safety pass — 29 November 2026

1. [x] Queue appraisal and associated paper creation together; rollback refused creation and allow a single-record retry.
2. [x] Protect blank/framework/pack/duplicate teaching creation from refused saves.
3. [x] Protect all revision-set creation entry points and retain the same practice card when rating queueing fails.
4. [x] Preserve existing records when removal cannot be queued; retain confirmation for retry.
5. [x] Open an existing linked reflection at Free quota; apply the limit only to new reflection creation.

Evidence: docs/record-safety-2026-11-29.md. Release: 2026-11-29-record-safety. Both Stripe secrets are now saved as secrets and applied in runtime revision 6; validity/sandbox tests remain outstanding. Live paid sales stay off. Earlier missing-secret notes are historical. No physical-device or independent-content review is closed by this pass.

## Next-five learning-editing pass — 29 November 2026

1. [x] Roll back refused saved-search creation and allow retry.
2. [x] Preserve teaching reference snapshots when attachment/detachment is refused.
3. [x] Restore reference reading-basis selections after refused saves.
4. [x] Retain invalid teaching-duration drafts across same-visit navigation, add inline validation and restore-saved-duration action, guard exports/unload.
5. [x] Add confirmed individual appraisal removal while preserving saved papers and linked learning; explain removed source appraisals in CPD.

Evidence: docs/learning-editing-2026-11-29.md. Release: 2026-11-29-learning-editing. Publication must be confirmed separately. Stripe remains off; sandbox and physical-device/content-review gates remain open.

## Independent completion pass — 29 November 2026

- [x] Protect all four autosave text editors with separate same-visit rejected-edit recovery, retry, text download, confirmed discard and stale-field protection.
- [x] Add global unsaved-text visibility and backup/export/refresh/clear/import/unload safeguards.
- [x] Add explicit reflection/card draft downloads and protect open reflection drafts from removal.
- [x] Publish a usable prototype support route, user-controlled email drafting and accurate backup/privacy/limits guidance.
- [x] Audit packaged assets/security/auth failures, independent RIS parsing, live research and current source-link availability; regenerate anatomy coverage inventory.
- [x] Verify primary navigation/control labels, teaching-duration recovery and Word export preparation in developer Chromium.
- [x] Consolidate remaining external gates in docs/COMPLETION-STATUS.md, keeping anatomy/content/device/Stripe/public-launch decisions open.

Release: 2026-11-29-completion-pass. Publication is confirmed separately by Sites.

Publication confirmed: version 45; deployment appgdep_6b0cb4abb978819192680938d2d36a90 succeeded, runtime revision 6. Current evidence and remaining gates: docs/COMPLETION-STATUS.md.

## Business/privacy arrangements — 29 November 2026

- [x] Publish current prototype privacy/storage/terms and clearly labelled planned paid cancellation/refund pages, linked at collection/support points, with downloadable copies.
- [x] Identify Sites-specific DPA and published transfer/subprocessor framework; retain exact unresolved per-Site backup/log and business-mail questions.
- [x] Implement signed-in privacy requests, owner-only inbox/review/closure, minimal register, duplicate protection and explicit expired-closed-record purge.
- [x] Establish support/complaint targets, retention rules, rights/incident procedures and supplier question drafts; no automatic replies, legal filings, fee payment or supplier contact implied.
- [x] Pass 240 tests, syntax/build, packaged assets/auth checks and fictional local-browser request/inbox/notice flow.
- [ ] Obtain actual paid seller identity/public business address and ICO status; resolve supplier/mailbox facts and Stripe tests before paid activation.

Current arrangements: docs/BUSINESS-AND-PRIVACY.md. Operational procedure: docs/PRIVACY-OPERATIONS.md. Release: 2026-11-29-privacy-business; publication is confirmed separately.

Publication confirmed: version 46, deployment appgdep_6b0cb895d72081918ddc69fe466ee14b succeeded. New privacy_requests table verified; current business/privacy arrangements in docs/BUSINESS-AND-PRIVACY.md.

## V1 continuation — 30 November 2026

See docs/v1-completion-2026-11-30.md for CPD review-date removal, direct due/future/undated views, reflection retraction warnings, new regression tests, focused helper checks and remaining build/device/anatomy/content gates. Source committed; full suite and deployment not verified. No fixed V1 acceptance criterion has been silently reduced.

## Owner acceptance and review — 2 December evening

- [x] Record owner-confirmed ICO amendment and positive physical-device checks.
- [x] Close hosted PDF and Word completed-download/open acknowledgements on separate owner confirmations.
- [x] Complete fresh AI-assisted non-anatomy content/source and security review; fix missing preview origin provenance and bound upstream research JSON.
- [ ] Obtain actual qualified independent content/security sign-offs; do not substitute this implementation-assistant review.
- [ ] Deploy current candidate through the guarded Mac process; preserve owner/recovery/workspace and disabled billing.

Current findings/evidence: docs/review-follow-up-2026-12-02.md.

## Owner clinical/security approval — 2 December

- [x] Record Andrew Lockhart’s explicit clinical and security owner sign-offs for the non-anatomy protected preview, including the updated BESS source.
- [x] Record successful pinned BESS deployment; connected live label verified and 19/19 public checks pass.
- [x] Separate owner approval from unperformed external independent review and preserve documented residual findings.

Canonical scope/version/evidence: docs/owner-signoffs-2026-12-02.md and its JSON record. This documentation-only update needs no deployment. Anatomy, Stripe/provider evidence and public/paid release remain separately controlled.

## Sign-in hardening continuation — 3 December

- [x] Read Dot handover first, verify bbc2f2f head and clean local working tree, fast-forward before edits.
- [x] Make preview logout navigation read-only; require same-origin POST for revocation/cookie clearing.
- [x] Share strict origin validation and add per-account login throttling alongside the IP budget.
- [x] Verify 66 focused Node checks, 8 native-browser checks and 18 disposable local Workers checks, plus both builds/packaged guards.
- [x] Preserve Dot storage-page clarification in its generator.
- [x] Prepare a target-guarded hosted sign-in QA runner; dry-run the deployment bundle.
- [ ] Run that isolated hosted QA from the Mac’s authorised Cloudflare session and inspect the PBKDF2 receipt.
- [ ] Resolve stronger password hashing, MFA/identity and operational alerting before wider use; no owner credential changes made.

See docs/SIGNIN-HARDENING-2026-12-03.md. Existing preview/owner records, billing, anatomy and completed restore/Stripe/downgrade QA are untouched.

## Atomic sign-in budget — 3 December interruption

- [x] Identify approximate binding behaviour behind Shared account budget attempt 6.
- [x] Add atomic D1 account budget; apply/journal migration only to disposable QA DB.
- [x] Deploy corrected QA-only bundle through authenticated Cloudflare dashboard.
- [x] Observe local 69 focused + 1 scheduled tests, 8 browser checks and 18 Workers checks pass before environment outage.
- [ ] Read the private scheduled hosted result; do not infer a pass from deployment.
- [ ] REMOVE temporary one-minute QA cron, click global Save and verify no cron remains.
- [x] Revalidate recovered sign-in source/builds: 70/70 tests and both builds/packaged checks pass; hosted result recorded.

Critical continuation: docs/SIGNIN-ATOMIC-CHECKPOINT-2026-12-03.md. Main preview/owner records untouched; Free downgrade rule, disabled billing and paused anatomy preserved.

## Hosted sign-in QA closure — 3 December morning

- [x] Read the private Cloudflare result: 18/18 hosted checks passed, including strict sixth-attempt denial.
- [x] Remove temporary QA cron, save and reload to verify none configured.
- [x] Confirm recovered local source matches GitHub byte-for-byte; retain original local reports.
- [ ] Decide and verify a stronger compatible hashing/identity approach: hosted native WebCrypto rejects 600000 PBKDF2 iterations.

Evidence: docs/signin-hosted-r3-2026-12-03.json and docs/SIGNIN-ATOMIC-CHECKPOINT-2026-12-03.md. Existing preview/owner records unchanged; no payment or anatomy activation.
