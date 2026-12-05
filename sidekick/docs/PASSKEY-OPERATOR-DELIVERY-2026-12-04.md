# Assisted setup operator delivery — 4 December 2026

Base inspected: d86f8f0f6d1e773e4d4fbc0313e8bbcce2edb4bb. Main deployment
remains blocked. No hosted code/config/schema/account was changed in this work.
The twice-passed 17-stage assistance run and earlier iPhone pilot were not rerun.

## 5 December local durability follow-up

[Local durability checkpoint](PASSKEY-OPERATOR-DURABILITY-2026-12-05.md):
10 new checks and 19 related regressions passed. The offline journal survives
restart and refuses repeat issuance until the exact grant is reconciled; it
is not a live issuer. Independent verified delivery and real enrollment stay
blocked. No hosted trigger, deployment or grant was created.

## Optional SMS preparation checkpoint

The owner agreed to prepare optional recovery/setup SMS while deferring paid
activation. See [SMS preparation](SMS-RECOVERY-PREPARATION-2026-12-04.md): isolated,
disabled-by-default candidate and **8/8 new local checks**. No sender was connected,
message sent or hosted state changed. This does not clear the blockers below.

## Recipient page now prepared and deployed closed

[Recipient handoff](PASSKEY-RECIPIENT-HANDOFF-2026-12-04.md) supersedes the missing-
recipient-page blocker below. The dedicated `/__qa/setup` page is verified on the
existing QA origin with delivery disabled. The old controller remains an automated
runner in historical builds. Independent recipient mapping, sender, identity,
durable issuance and exact delivery approval are still missing; no grant was issued.

## Current decision: BLOCKED BEFORE ISSUANCE OR SENDING

The connected Gmail profile confirms control of an email mailbox. It does not
establish that a particular fictional account has an approved, previously
verified delivery mapping to that mailbox. No messages or drafts were created.
There is no exposed SMS/Twilio/mobile delivery tool. Plugin discovery returned
only uninstalled alternatives; none was installed, purchased or connected.
Personal-context retrieval was unavailable, so it supplied no evidence of a
previously verified independent contact. A supplied phone number, email
signature, successful prior iPhone passkey check or new app connection must not
be substituted for an established contact-verification record.

Both recipient/channel mapping and a usable independent second-channel sender
remain unverified. Real delivery and receipt confirmation are untested. Approval
is also absent. Do not mint an expiring hosted grant while these remain blocked.
Only fictional example.invalid accounts are permitted in this scope; any approved
owner-controlled test destinations must be bound explicitly to the fictional
fixture in a private operator record. No customer contact is authorized.

Verified by a read-only browser visit:
https://physiosidekick-signin-qa-8762a559982e.theconfidentphysio.workers.dev/__qa/passkey-app-control

This serves **Run isolated passkey application checks**, an AUTOMATED QA runner
with one execution-code field. It is not a recipient two-code setup page. Do not
put either setup code there or rerun the app suite. The existing bundle only
forwards app routes for its fixed, operator-authorized test stages. A recipient
route/session handoff on this same disposable target still needs preparation
and verification after delivery-channel preflight; no usable recipient URL is
claimed here. Do not substitute the normal preview URL.

## Private operator procedure

1. Check the exact existing QA Worker/database IDs against QA_TARGET in the
   rehearsal module; reject main, other realms, real addresses, disabled users,
   verified-passkey holders and passkey-only accounts. Read the existing account
   record directly; claimed identity/contact details from this request are not
   authoritative. Preserve original account/recovery/workspace/session fields.
2. Independently match the requester to that existing account using established
   records and a trusted operator. Record operator ID, private identity-evidence
   reference and current check time. Do not use DOB/security questions or a new
   email assertion as adequate proof. If continuity cannot be established, stop.
3. Resolve an established verified email record and a separately verified mobile,
   messenger or callback record belonging to the SAME recipient. Verification
   must predate this request. Reject email aliases, the same mailbox/chat, shared
   control domains, new/unverified contacts or unavailable transport. Neither
   live channel is accepted yet in this session. Retain only opaque references
   in public receipts; keep destinations/evidence in the private operator record.
4. Obtain approval for this exact fictional account, the two resolved channels
   and the specific test delivery. Before sending, confirm both transports are
   ready and the iPhone recipient page is verified on this QA origin. These
   approvals do not authorize production migration, public registration or sales.
5. Only then issue two independent random 256-bit proofs with a common expiry
   at issuance +15 minutes. Store the existing domain-separated combined digest,
   realm and expiry, never raw codes. Keep codes only in private ephemeral
   transport memory. Never put them in subjects, chat, URLs, screenshots, logs,
   shared documents, provider error dumps or GitHub. Never send both through one
   channel. The actual transport must support this confidentiality requirement;
   token-redacting error handling alone does not prove provider log safety.
6. Deliver the first proof only to the approved email record; deliver the second
   only to the independent approved record. Keep separate opaque provider
   receipts. A queued/accepted response is NOT confirmation of delivery. Confirm
   both arrivals without asking the user to quote either proof. Do not present
   the setup as ready until both are confirmed and the grant is still current.
7. On missing/ambiguous/failed delivery, expiry or cancellation, revoke the current
   grant immediately and clear ephemeral proofs. If it was already redeemed,
   revoke only current, unverified enrollment authority for this fictional
   workflow; never invalidate legacy/verified access. A verified key requires
   review, not an automatic reset. After a crash, unknown receipt or uncertain
   concurrent operation, stop and reconcile private D1/transport receipts first.
8. Reissue requires a fresh independent identity check and fresh exact approval.
   Revoke old unused authority and generate BOTH proofs anew. Never resend one
   half paired with an older half. Serialize issuance per account. The rehearsal
   has a process-local lock and refuses an unknown existing grant; a distributed
   live issuer/durable audit/transport integration is NOT implemented or accepted.
9. Recipient-only steps, once ready: open the separately verified recipient page
   in Safari; enter both privately received codes there before expiry; complete
   the requested setup; save the offline recovery code privately if requested;
   reply “done” without codes or screenshots. No Terminal work is needed.
10. After “done”, operator reads a sanitized server receipt on the existing QA D1:
    consumed grant; expected fixture only; verified assertion/activation state
    as applicable; no remaining enrollment authority; original fields/unrelated
    accounts unchanged. Revoke leftover fictional sessions/grants, clear scoped
    operator access and test keys when appropriate, pause any temporary live
    stream, verify no recurring cron, and save only counts/status in GitHub.
    Never infer success from “done” alone. This post-user receipt is still pending.

## Separate operator rehearsal

qa/passkey-operator-workflow.js is offline, fictional-only and SIMULATION ONLY.
It is not imported into a Worker, exposes no issuance URL and rejects live
adapters. It does not install a provider or claim that destinations are verified.
Its explicit record checks are guards for a trusted operator, not an identity
verification service. The two simulated sinks capture only their own proof;
they do not send email/SMS. The delivered pair is submitted to the actual gated
redemption handler using temporary SQLite and a fictional account, without
repeating enrollment/activation/real-device app acceptance.

New tests: node --test tests/passkey-operator.test.js — **6/6 passed**.
They cover unavailable/new/same-channel/identity/approval/target refusal, no
issuance when blocked, independent simulated delivery and one-use redemption,
partial/queued/exception delivery revocation, expiry/reissue/stale receipts,
legacy account preservation, enrollment cleanup, live-adapter refusal and
unknown-grant refusal. No actual provider delivery, hosted operator mutation,
real recipient identity verification or distributed operator acceptance claimed.

## Single next request to owner

Identify the already-established independent second delivery channel, its prior
verification record and an authorized available sender, and confirm the approved
email-to-fictional-fixture mapping. Approval must name both resolved channels for
this fictional-only test. A new contact detail by itself is insufficient. Until
then no sending approval is actionable, no setup codes are issued, and there is
no recipient-facing iPhone checklist to execute. The verified controller URL
above is retained as QA evidence only. Keep all existing Free/anatomy/Stripe/main
preview restrictions unchanged.
