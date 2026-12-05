> **Current development checkpoint:** [Operation Skynet: research access, provider decisions and launch gates](DEVELOPMENT-CHECKPOINT.md). The older entries below remain historical.

> **Current non-clinical checkpoint (5 December 2026):** see the [closeout and CPD pair candidate](NON-CLINICAL-CLOSEOUT-2026-12-05.md). Historical releases and open items below are superseded where the checkpoint records newer evidence.

# 5 December: sixth set of ten improvements

[Development evidence](TEN-RECOMMENDATIONS-ROUND-6-2026-12-05.md).
A [sync-only protected hotfix candidate](PROTECTED-SYNC-HOTFIX-2026-12-05.md)
passed 19 local checks. It is not deployed: the hosted incumbent, paired
bindings and authenticated sync.js response must be confirmed before release.
Later session/cache changes remain development-only. No live setting changed.

---

# 5 December: fifth set of ten improvements

[Development changes and evidence](TEN-RECOMMENDATIONS-ROUND-5-2026-12-05.md).
Cross-device save recovery, collections, CPD, RIS and a saved-record
rollback rehearsal. All are development or local verification changes;
the protected app stays on e8645bc5. Live billing and customer email remain off.

---

# 5 December: fourth set of ten improvements

[Development changes and evidence](TEN-RECOMMENDATIONS-ROUND-4-2026-12-05.md).
Improved CPD and library workflows, evidence resolution and privacy request
consistency; rehearsed the paired protected package and added further local
billing safeguards. Main protected app stays on e8645bc5. No live changes.

---

# 5 December: third set of ten improvements

[Development evidence and release boundaries](TEN-RECOMMENDATIONS-ROUND-3-2026-12-05.md).
Privacy inbox, backup and workspace search improvements are in development;
release and billing-readiness checks are local or CI only. The protected app
remains on e8645bc5. No deployment or live billing/customer email change.

---

# 5 December: ten more improvements and the protected app

[Development and bounded app release evidence](NEXT-TEN-AND-PROTECTED-APP-2026-12-05.md).
All 577 local tests passed. The eligible app.js fixes are live in the protected
app at e8645bc5 (rollback: 8ea98d07), and 23 signed-out hosted checks passed.
Do not promote the mixed engineering branch, point the main app at the QA
notice schema, enable live billing or change account recovery.

---

# 5 December automatic cancellation email QA

[Isolated automatic notice harness](CANCELLATION-EMAIL-AUTOMATIC-SANDBOX-2026-12-05.md)
passed: a real Stripe sandbox cancellation reached the signed local webhook,
queued one notice, dispatched via Resend, and reached Gmail Inbox. Fixture
cleanup passed. No repeat needed. Production recipient mapping, durable
dispatch operations, and release approval remain gates. No normal preview
or live billing change.

---

# 5 December cancellation notice delivery checkpoint

[Provider-to-inbox receipt](CANCELLATION-NOTICE-QA-2026-12-05.md): one approved
fictional cancellation notice reached the owner's Gmail inbox via Resend.
No repeat needed. The automatic app workflow remains off: verified customer
recipient mapping, dispatch and end-to-end webhook-to-inbox acceptance are
still release gates. No preview or live billing change.

---

# 5 December development handover: ten launch-readiness improvements

[Changes, evidence and remaining gates](LAUNCH-READINESS-TEN-2026-12-05.md).
Cancellation notice copy, an isolated outbox and no-send verification are in
development; automated cancellation email remains off. Support,
saved-paper filtering, privacy operations, release checks and backup import
were improved locally. No preview deployment, live billing, public
registration, real account changes or anatomy work.

---

# 5 December self-service cancellation checkpoint

[Portal cancellation and customer-notice QA](STRIPE-PORTAL-CANCEL-QA-2026-12-05.md):
real Stripe sandbox confirmed the customer portal scheduled cancellation for
the original paid term end and left the subscription active. Fixture cleanup
passed. Do not repeat. Durable customer notices remain unimplemented; draft
and acceptance criteria are documented. No email sent.

---

# 5 December Stripe cancellation and refunds checkpoint

[Stripe sandbox provider receipt](STRIPE-CANCEL-REFUND-REHEARSAL-2026-12-05.md):
the £7.99 first-charge and £79 annual renewal refunds each posted exactly
once after retry. Stripe kept the subscription active after stop-renewal
was scheduled, then ended it without charging again. Fixture cleanup
passed. Do not repeat Checkout, portal opening, or these provider checks.
The subsequent portal cancellation passed above; durable customer notices
remain a paid-launch blocker. Live billing and public registration stay off.

---

# 5 December support and launch preparation

- [Fictional support, data request and outage drill](SUPPORT-OPS-REHEARSAL-2026-12-05.md)
  passed 20/20 local checks. No live sending, disclosure, alerting or outage.
- [UK paid-launch draft and go/no-go checklist](UK-PAID-LAUNCH-POLICY-DRAFT-2026-12-05.md)
  prepared, not approved or published. Terms, cancellation and refund gates
  remain separate from the already passed hosted sandbox evidence.
- Billing and public registration remain off. No change to production,
  recovery, personal information or outside review permissions.

---

# 5 December protected preview release checkpoint

[Repeatable usability-only release](PROTECTED-PREVIEW-RELEASE-RUNBOOK.md)
is prepared and rehearsed. Use it for approved asset-only preview updates,
not to promote the mixed engineering auth source. The protected preview
remains at `8ea98d07`; a compatible rollback is available. Earlier notes on
the initial CPD changes being undeployed are historical. No real accounts
or billing changes. The independent reviewer briefs remain available without
any contact or disclosure.

---

# 5 December engineering update: local usability and filtered exports

[Evidence and remaining device checklist](USABILITY-EXPORTS-2026-12-05.md).
Local fictional verification passed: 60 populated layout/axe cases, 110 keyboard
Tab transitions and actual filtered PDF/Word content and link inspection.
Fixed CPD filter focus, dialog-close focus races, enlarged-text sidebar/reflow,
date-control focus and orphan PDF labels. Regression tests and local-only CI
were added; GitHub CI run 47504347970 passed. Changes are on the development branch only; no main preview or
real-account change. Actual iPhone Safari/VoiceOver acceptance remains pending
for these changes when an authorised disposable build is available. No repeat
Zotero, hosted Stripe, owner recovery or supplier check is needed.

---

# 5 December checkpoint: resume with non-anatomy usability

This checkpoint takes precedence where the historical work order below differs.

- **Protected-preview supplier evidence recorded:** [account evidence](EMAIL-SUPPLIER-ACCOUNT-EVIDENCE-2026-12-04.md). Cloudflare D1 shows Western Europe and no enforced jurisdiction, Time Travel is seven days, and Workers Free dashboard logs have a published three-day retention. Resend Free has standard 30-day email/log retention. DPA copy kept privately. Resend MFA and Google 2-Step Verification are owner-confirmed on. Current owner recovery sender was verified; the existing support inbox remains for low-risk preview queries, with no patient data. This is not broad paid/public privacy approval.
- **Hosted Stripe sandbox acceptance passed:** [hosted receipt](HOSTED-BILLING-SANDBOX-QA.md). £79 annual app Checkout, signed hosted webhooks granting Paid, Customer Portal opening/return and portal cleanup. Prior £7.99 provider Checkout and cancellation, downgrade/export behavior, fictional hosted restore/isolation, basic PDF/Word downloads, and owner passkey setup are preserved. Do not repeat merely to reconfirm. Live billing remains off; no real charge or public release approved.
- **Invited-user recovery paused:** [local durability receipt](PASSKEY-OPERATOR-DURABILITY-2026-12-05.md). Ten new durability checks plus 19 regressions passed; no real channel delivery or production issuer approved. Signal was considered as a manual second channel, but no already verified independent recipient is available for a pilot. No messages, codes, deployment, paid SMS or real-account changes. Do not substitute a new contact, use the same email route twice, or try to source contacts on the owner's behalf.
- **Next:** non-anatomy usability and accessibility. Inventory prior acceptance first; work on a local or existing disposable build with fictional records. Prioritise keyboard/navigation/focus, iPhone/Safari and VoiceOver, then filtered multi-record exports (content and excluded records, not repeating basic downloads). Zotero is complete. Defer EndNote unless compatibility is specifically requested. Verify real-device or importer claims only with the actual device/app; otherwise capture the automated evidence and list the smallest remaining owner check. Fix and regression-test reversible issues on the development branch, write a short evidence report, then batch any indispensable manual steps. No changes to the existing preview or existing accounts. Anatomy remains paused, Cloudflare stays Free and live billing stays off.

- **Zotero Desktop RIS interop passed on macOS (5 December):** the retained two-record fictional Sidekick `.ris` fixture imported into a separate Zotero collection. Screenshot confirmed both titles appeared; owner confirmed the accented/multiple creators, year and placeholder DOI on the knee record and the absence of a DOI on the shoulder record. The handoff is file-based: export `.ris` from Sidekick, then import into Zotero. No Zotero account link, sync, paid plan or API integration is needed. This verifies actual Zotero import of the fixture, not EndNote or a fresh live export. No screenshot or private account detail is committed. Do not rerun merely to reconfirm.

---

# PhysioSidekick — current to-do list

Updated 4 December 2026 against branch checkpoint f5b17d5. This is the current
work order; older unchecked items are historical where completion receipts
supersede them. It does not authorise purchases, external sending or public launch.

## Completed — do not repeat merely to reconfirm

- [x] Owner passkey registered at the real app address and successful sign-in
  independently verified on the server.
- [x] New passkey recovery generated, privately saved by the owner and server
  digest/issue-marker presence verified. The assistant has not read the code.
- [x] Temporary owner enrollment/challenge/recovery-resumption state clear;
  real owner passkey and verified session retained.
- [x] Optional owner setup deployed; stable entry works through both sign-ins.
- [x] Exact 0010/0011 migration rehearsal, atomic journals and main application
  completed; rejected 0009 and assistance 0012 were not applied to main.
- [x] Guard-only quota/security fixes already deployed; existing over-limit
  records remain readable, editable and exportable, with additions blocked only.
- [x] Recorded owner device/accessibility checks, clinical/security owner
  approvals, PDF/Word download/opening, isolated Stripe checks and disposable
  restore/isolation QA retained. These are not independent external certification.

Evidence: owner-optional-setup-complete-2026-12-04.json,
owner-setup-entry-live-2026-12-04.json and DOT-QA-HANDOVER-2026-12-03.md.

## Next engineering and operations work

1. [ ] Finish the in-app account experience: make passkey setup discoverable in
   normal account settings, show clear setup/recovery status without secrets,
   and remove or hide unavailable invitation/closure controls from the narrow
   owner flow. Preserve server checks, existing sign-in and records.
2. [ ] Establish a clean normal release path: isolate the accepted Free-compatible
   authentication implementation from rejected password engineering source;
   reconcile selected accepted changes with the normal main-branch/deployment
   process. Keep the current source-promotion block until a concrete replacement
   passes affected checks. Never promote loose source, apply all migrations or
   deploy the CPU-failing KDF. The live pinned overlay already works; this item
   concerns maintainable source/release integration.
3. [ ] Finish existing invited-user enrollment/recovery. Accept a durable
   operator issuer, identity checks, revocation/reissue and real delivery only
   after two independent previously verified recipient channels and usable
   confidential senders exist. Current operator code has fictional/local QA
   evidence; that is not live delivery acceptance. Preserve established accounts.
4. [ ] Complete operational monitoring: verify an existing operator alert
   destination, delivery and incident handling; document actual log retention,
   access and deletion. Monitor Free resource limits and error/rate-limit trends.
   Draft thresholds and logging code alone are not operational alert delivery.
5. [ ] Close supplier/account evidence: Cloudflare processing, jurisdiction,
   logs/backups/erasure and applicable agreements; Resend account, verified sender,
   DPA/retention/deletion; support-mailbox security, monitoring and data handling.
   Keep PhysioSidekick evidence separate from Project Sherlock. Do not purchase
   services, accept contracts, change providers or send supplier emails by implication.
6. [ ] Reconcile published notices, support/rights/complaints procedures and the
   governance register with the actual deployed architecture and verified supplier
   facts. Preserve the owner's already confirmed identity, address, non-VAT and
   ICO amendment facts; do not ask for those again. Record any genuinely missing
   confirmation/evidence privately rather than publish personal evidence in GitHub.
7. [ ] Obtain the outstanding qualified independent content/security review,
   remediate findings and record scope/date/limits. Existing owner clinical and
   security approvals remain accepted; they do not establish an external
   penetration test or independent review of the supplied FCP/student material.
8. [ ] Before wider access, assemble one release-readiness decision: exact
   accepted source/artifact, deployment and rollback, supplier/support evidence,
   affected-change checks and any specifically unverified acceptance criteria.
   Reuse completed QA; reopen only criteria changed by new code or findings.
   Preserve invite-only access and the existing account/record continuity rules.

## Owner choices or approvals — batch only when needed

- [ ] Optional: decide whether to enable passkey-only access after the completed
  owner setup. It is currently OFF. This is a separate personal choice, not an
  unfinished prerequisite for optional passkey use. No further setup task is due now.
- [ ] When a concrete review/support/delivery proposal is ready, supply only
  genuinely missing account evidence or approve the specific necessary contact.
  Do not request generic rollout permission again or ask for secret codes in chat.
- [ ] Give the final wider-beta/public/paid release decision when its evidence
  is ready. Present unresolved risks and the concrete proposal together.

## Deferred or explicitly paused

- [ ] SMS: optional, not needed for this owner's completed session-plus-emergency
  setup. No provider/account/purchase or sending is active. Reconsider only if a
  verified second channel is needed and the cost/abuse controls fit the constraints.
- [ ] Billing: finish only remaining app-initiated sandbox and deployment-specific
  acceptance when taken up separately. Existing completed Stripe tests stay closed.
  Live Stripe and both billing readiness flags remain OFF; no real charges.
- [ ] Anatomy: remains PAUSED. Licensing/comprehensive coverage and independent
  anatomy review remain future V1 gates, not current work or permission to spend.

## Boundaries for every item

Cloudflare stays Free. Preserve owner credentials, original recovery, enrolled
passkeys, sessions, workspace and protected invite-only preview. No real-user
records for QA. After enrollment, rollback uses compatible owner code or pinned
fail-closed maintenance; never a password-only downgrade. A working private
preview and completed owner passkeys do not by themselves establish public or
paid-launch readiness.
