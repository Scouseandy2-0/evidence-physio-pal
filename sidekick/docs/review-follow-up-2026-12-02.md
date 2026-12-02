# Non-anatomy review and owner acceptance — 2 December 2026

Current update: [Owner clinical/security sign-offs](owner-signoffs-2026-12-02.md) are approved by Andrew Lockhart on 2 December 2026 for the non-anatomy protected preview. BESS deployment accepted; live release label verified and 19/19 public checks pass. Earlier pending-owner-approval/deployment statements below are historical. No independent external review or penetration test is claimed.

This is an AI-assisted developer/source review, performed by the implementation assistant. It is not organisationally independent, qualified clinical approval, legal advice, a penetration test or a public-release decision. Independent reviewer names, dates and decisions remain blank in the review workbooks. Anatomy integration and its fifth student unit are excluded.

## Owner acceptance now recorded

| Item | Evidence | Status |
|---|---|---|
| ICO amendment | Andrew reported that the ICO record has been updated with this app | Owner-confirmed complete; no certificate/reference or scope assessment invented |
| Physical devices | Andrew reported that physical-device checks look good | Owner acceptance recorded; no inferred browser/screen-reader matrix or full WCAG conformance |
| Hosted PDF | Assistant requested the portfolio download in connected Mac Chrome; Andrew separately confirmed it arrived and opened correctly | Completed download and opening acknowledged |
| Hosted Word | Assistant requested the .docx portfolio download in connected Mac Chrome; Andrew separately confirmed it arrived and opened correctly in Word/Pages | Completed download and opening acknowledged |

The connection could not access Chrome's internal download history and did not receive a completed-download event. The owner's direct observations close these two acceptance items. No claim of agent inspection of Downloads or document contents is made. No personal record text, filenames, email addresses or account IDs are published here.

## Content review

Read all 20 questions/answers/explanations in the four non-anatomy student units and all six FCP packs, including their 18 self-checks, preparation, case, objectives and source/scope labels. Existing versions remain source-linked drafts; this pass changes no approval fields. These findings are a source comparison, not an independent sign-off.

| Content | Finding and scope | Primary source checkpoints |
|---|---|---|
| Finding papers | Concept searching, bibliographic identity, filter/index limitations and relevance-versus-quality distinctions are consistent with the source. Index presence is not claimed to provide full text | NLM PubMed User Guide: search, filters, Best Match, publication-type hierarchy; https://pubmed.ncbi.nlm.nih.gov/help/ |
| Study design | Question/design matching, cohort prognosis, qualitative experience and explicit systematic-review methods are supported. RCT label is not treated as a quality guarantee; meta-analysis is not required of every systematic review | CASP study designs https://casp-uk.net/study-designs/ ; Cochrane chapter 3 https://training.cochrane.org/handbook/current/chapter-03 |
| Interpreting results | Recalculated the fictional 20/100 versus 10/100 example: absolute difference 10 percentage points, relative reduction 50%. The specified interval spans benefit and harm. Statistical significance is not called clinical importance | Cochrane chapter 15, sections on interpreting intervals, absolute/relative effects and continuous outcomes: https://training.cochrane.org/handbook/current/chapter-15 |
| Appraisal | Design-specific appraisal, unknown follow-up information, applicability and outcome-specific certainty are appropriately distinguished. Five GRADE downgrading domains agree with chapter 14 | CASP critical appraisal/checklists; Cochrane chapter 14 https://training.cochrane.org/handbook/current/chapter-14 |
| Knee OA | Tailored exercise, possible supervision, initial discomfort and education/behaviour support are consistent with mapped recommendations. No individual dose or instruction to ignore new symptoms is supplied | NICE NG226 1.2.1–1.2.3, 1.3.1–1.3.4: https://www.nice.org.uk/guidance/ng226/chapter/Recommendations |
| Low back pain | Changed presentations/alternative causes, individual advice/activity and preference/capability-aware group exercise are appropriately scoped | NICE NG59 1.1.1, 1.2.1–1.2.2: https://www.nice.org.uk/guidance/ng59/chapter/Recommendations |
| Shoulder | The 2021 source is explicitly dated, with no copied injection limits or universal imaging rules. **Currency follow-up remains:** BESS now lists a 2025 subacromial pathway. A clinician should compare that pathway and local policy before teaching; this review does not approve the older pack as current comprehensive guidance | https://bess.ac.uk/bess-boa-primary-intermediate-care-shoulder-pain-guidelines/ ; newer pathway index https://bess.ac.uk/bess-boa-patient-care-pathways/ and https://bess.ac.uk/subacromial-pain-2/ |
| Inflammatory conditions | Persistent synovitis/referral, normal tests not excluding urgent referral when criteria apply, and investigations not delaying referral are supported. The axial material does not turn a single symptom into a diagnostic rule | NICE NG100 1.1.1–1.1.4 https://www.nice.org.uk/guidance/ng100/chapter/Recommendations ; NG65 recognition/referral https://www.nice.org.uk/guidance/ng65/chapter/Recommendations |
| Uncertainty and records | Reassessment, scope/referral and accurate/timely records are supported; no negative finding is fabricated | NG59 1.1.1; HCPC conduct standards effective September 2024, sections 3 and 10 https://www.hcpc-uk.org/standards/standards-of-conduct-performance-and-ethics/ |
| Safety-netting | Explicit ownership and understandable plans are consistent with sources. NG12's suspected-cancer scope is stated; the original communication scaffold is not called validated or used as a universal MSK deadline | HCPC communication/records; NICE NG12 1.14–1.16 https://www.nice.org.uk/guidance/ng12/chapter/recommendations-on-patient-support-safety-netting-and-the-diagnostic-process |

Primary pages were checked through official web retrieval/search on 2 December. Direct NICE chapter opens intermittently failed; official NICE indexed recommendation text/PDF extracts supplied the specific checkpoints. The BESS index confirms the newer pathway exists, not that its full text has been reviewed here. Earlier source-location/version metadata remains historical; retrieval today does not itself approve content currency. No new treatment protocol, prescribing instruction or patient-care claim is introduced. Linked CASP material is not bundled; commercial content/permissions review remains separate.

## Security review and fixes

Reviewed preview routing, authentication, account/recovery, workspace scoping, publication access/retrieval and billing boundaries. Source and local tests show the controls below; actual supplier configuration, keys, backups, mail handling and hosted cross-account isolation require separate evidence.

| Area | Finding |
|---|---|
| Preview sign-in provenance | Fixed: requests with neither Origin nor same-origin Fetch Metadata were accepted before credential checking. They now fail 403; a valid same-origin Origin or explicit same-origin fallback is needed, and cross-site requests still fail. This was defence in depth, not an observed authentication bypass |
| Publication response memory | Fixed: research JSON had a timeout but no byte cap. New reader enforces a 4 MiB decoded-stream limit before parsing, checks declared size, cancels oversized streams and preserves provider fallback/error behaviour. Tests cover absent/understated lengths, cancellation, split UTF-8 and malformed JSON |
| Browser test fidelity | Removed Chromium's optional --disable-web-security flag from the native-form QA runner. Same-origin and hostile-form checks now run with normal browser origin enforcement |
| Identity/session | Gate-first routing, stripped spoofable identity, hashed opaque account tokens, bounded session expiry, secure HttpOnly cookies, disabled-account rejection and revocation controls reviewed. No real owner session/password/recovery operation exercised |
| Account/DB isolation | Parameterised queries and account-scoped workspace access; atomic registration/recovery and last-owner guards reviewed. Regression evidence is local; no live two-account penetration test claimed |
| Recovery | Emergency code and owner-only email recovery exist. Email tokens are hashed, short-lived, single-use and bound to the owner; resend cooldown and generic delivery failures apply. The earlier review's statement that recovery/reset was absent is superseded |
| Input/output | Request bounds, HTTPS URL handling, escaped user text, protected exports and no identity forwarding to publication providers reviewed. No independent XSS/fuzzing certification |
| Billing | Preview billing routes remain hard-disabled; both billing flags stay false. No live Stripe/customer operation or external message was used for testing |

Open security findings before broader/public use:

- Password hashing currently uses PBKDF2-HMAC-SHA-256 at 100,000 iterations, below OWASP's current 600,000 PBKDF2-SHA-256 recommendation. The code records a Workers runtime constraint. This pass did not independently benchmark/confirm that runtime limit; do not increase it blindly and risk locking out the owner. Obtain a runtime-tested migration/authentication decision and independent security review. https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html ; runtime reference https://developers.cloudflare.com/workers/runtime-apis/web-crypto/
- Signed-in publication requests bypass the anonymous discovery budget; implement and verify appropriate authenticated quotas/cost controls before broader exposure. Existing protected invite-only preview is not evidence of public abuse resistance.
- Logout is a GET route; an authenticated same-site/top-level navigation may force logout. No data disclosure or account mutation beyond logout is inferred. Review a POST/CSRF-protected logout migration with native navigation testing.
- MFA, breached-password screening, broader identity/email verification, general recovery, monitoring/incident exercises, supplier/retention evidence and external penetration testing remain unverified or absent as detailed in the release record.

## Validation and release boundary

342/342 Node tests pass, including four new regression cases. Syntax, production and preview builds, both packaged-Worker checks and guarded deployment target checks pass. Six native-browser form checks pass with normal origin enforcement (browser-preview-auth-review-2026-12-02.json). npm audit reports zero known vulnerabilities; this is a dependency-database result, not a security certification. Existing 117 accessibility cases and 11 disposable-browser workflows are prior evidence, not claimed freshly rerun for this server-only patch.

These changes have no schema migration, new dependency, recovery reset, account invitation or billing activation. Candidate source must still pass the existing Mac guarded deployment/backup process. An independently qualified clinical reviewer and an external security reviewer have not signed off. Do not mark their gates complete using this document.

## Subsequent owner instruction

Andrew approved the new BESS source and reported the ba0545e Terminal deployment completed without issues. Hosted workflow-checks label and 19/19 public checks confirmed. See bess-source-update-2026-12-02.md for the subsequent source refresh, its separate deployment status and retained independent-review boundary. This supersedes the earlier shoulder source-location follow-up for the mapped sections only.
