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
