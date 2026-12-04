# Optional SMS preparation — 4 December 2026

Inspected branch head: d37d090e94495513db45029622122be1f5b7e7a6.
Decision: prepare optional assisted-setup/recovery support; defer paid activation.
SMS is OFF. No provider account, purchase, message, hosted deployment, migration,
contact change or change to the normal preview was made. Main promotion remains
blocked. Cloudflare stays Free; anatomy and live Stripe remain paused.

## Prepared candidate

`worker/sms-recovery.js` is isolated preparation code, with no app imports or
public route. Its live entry point always refuses sending, even if a caller
supplies enable flags or credentials. No network client/provider SDK is included.
The separately named rehearsal function requires an explicitly injected mock
adapter. That marker is a trusted-test convention, not a sandbox for arbitrary
injected JavaScript; use only the local in-memory mocks in the tests.

Requests require matching recipient/account references, established verified
mobile evidence predating the request, a current operator identity check, exact
job/destination approval and a current short-lived code. These are guards around
trusted operator records, not a service that verifies identity or a phone number.
A newly entered number or freshly received OTP cannot authorize recovery of an
existing inaccessible account. Enrolling a future recovery number needs a
separate authenticated, approved ownership-verification flow; none is exposed.
Email and mobile still need independent previously verified recipient mappings.

The candidate permits ordinary UK mobile-format prefixes only (071–075,
077–079), excluding 070 personal numbers and 076 paging. Format is not proof of
ownership, destination country, line type or routability; provider/recipient
verification must establish these before any future activation. Fictional tests
use reserved drama-number-format fixtures only and never send to them.

The fixed template contains one setup/recovery code, purpose and expiry only.
No arbitrary body, name, clinical data, email, link, login or marketing message
is supported. The character set/length stay within one GSM SMS segment.
Twilio-shaped payloads request a queue lifetime no longer than remaining code
validity, content discard and address obfuscation. Payloads remain ephemeral;
never log them, raw provider errors, phone numbers or codes.

## Rehearsed limits

One atomic SQLite reservation enforces 10 attempts per UTC day, 50 per UTC month,
2 per destination per UTC day and a 60-second destination cooldown. Duplicate
job IDs cannot send twice. Failed/unknown attempts consume the reservation;
there is no automatic retry or refund. Per-number limits cannot be bypassed by
changing the account ID. Provider acceptance never counts as delivery.
Storage unavailable means refusal before transport; uncertain receipt storage
never reports delivery and retains the reservation for reconciliation.

`qa/schema/sms-recovery-budget.sql` is LOCAL REHEARSAL ONLY, outside drizzle. It
stores opaque job IDs, keyed destination digests, UTC periods, time and status;
no number, code or message body. Never apply it to either hosted database as part
of this checkpoint. The HMAC key must remain stable and secret: rotation or
clearing rows can reset recipient counters. A live implementation must use a
trusted clock, server-side records and shared durable storage across all senders.
These application attempt limits are not a guaranteed currency spending cap.
Provider fees, rental, tax, retries outside this component and changing prices
would need separate controls. No billable service is enabled.

## Activation gates — still unfinished, no owner action needed now

1. Make an explicit later decision that demand justifies an SMS provider, its
   costs and any sender registration. No paid account or subscription is approved.
2. Establish private email/mobile mappings to the fictional account using prior
   verified records; complete independent identity checks. No real-user contact.
3. Review provider retention/subprocessors and enable required account-level
   privacy/redaction settings. Test effective retention: payload parameters alone
   do not prove that codes stay out of provider logs. Twilio can reject discard
   when its required account privacy settings are absent; fail closed.
4. Implement a separately reviewed live adapter, scoped secret storage, provider
   country/recipient restrictions and shared durable attempt budget. Preserve
   existing sessions, credentials, account data and the source-promotion block.
5. Authenticate provider callbacks with the official supported signature validator,
   bind receipts to their exact job/recipient, and handle duplicates, forged/stale
   callbacks, delays, failed delivery and uncertain POST results. No live callback
   endpoint or provider receipt verification exists in this candidate.
6. Serialize the two-channel issuance/revocation/reissue workflow durably. Revoke
   both proofs on partial/unknown delivery; never silently resend one half.
   Prepare and verify the recipient-facing page on the EXISTING disposable QA
   origin. Its current controller URL is an automated runner, not that page.
7. Only after private preflight, obtain exact sending approval in one combined
   owner request. Test real delivery separately from already-passed app checks.
   Then verify redemption, server receipts and scoped cleanup. No migration or
   authentication promotion follows automatically from an SMS delivery test.

## New local verification

`node --test tests/sms-recovery.test.js` — **8/8 passed**.
Covers disabled live entry, identity/verification/approval/purpose/expiry gates,
mock-only boundary, missing storage, 16 concurrent reservations capped at 10,
duplicate refusal, recipient cooldown/day cap across account IDs, monthly cap,
accepted/failed/unknown handling, missing HMAC key, receipt-storage failure,
retained budget and sanitized returned results. SQLite tests are not hosted D1
or actual provider acceptance. No completed passkey, iPhone, clinical, export,
Stripe, restore or hosted assistance tests were repeated.

Provider references reviewed for preparation:
- https://www.twilio.com/docs/messaging/api/message-resource
- https://www.twilio.com/docs/api/errors/30029
- https://www.twilio.com/docs/usage/security
- https://www.twilio.com/en-us/sms/pricing/gb

The existing operator runbook remains authoritative for two-channel identity,
expiry, revocation, reissue and cleanup. SMS preparation does not resolve its
missing sender, recipient mapping or recipient-page blockers.
