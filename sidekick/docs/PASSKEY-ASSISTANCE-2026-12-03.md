## Operator delivery continuation — 4 December 2026

See [operator workflow and blockers](PASSKEY-OPERATOR-DELIVERY-2026-12-04.md) and
[separate operator rehearsal receipt](passkey-operator-delivery-2026-12-04.json).
Six new local operator tests pass; neither the completed hosted app suite nor
the iPhone pilot was repeated. Real delivery is blocked before issuance: a
verified independent second channel/sender, approved fixture/contact bindings
and a recipient handoff are not established. No codes were sent or printed.
Main deployment remains blocked.

# Assisted passkey setup for existing accounts — 3 December 2026

## Hosted check completed — 4 December 2026

[Hosted receipt](passkey-assistance-hosted-2026-12-04.json): **17/17 HTTP stages passed twice** on the existing Cloudflare Free QA Worker. The second run used the same exact deployed build and a fresh fictional fixture with live tracing. **16/17** stage CPU samples were visible, all **3–7 ms**. The successful two-code redemption used **4 ms**; the unsampled stage is marked unknown. [Cloudflare lists a 10 ms Free HTTP CPU limit](https://developers.cloudflare.com/workers/platform/limits/#cpu-time).

Both runs preserved other QA accounts, sessions and workspaces. D1 readback confirmed both fictional grants and passkeys were cleared, all fixture sessions revoked, and one-use operator/browser access removed. The live stream was paused; no recurring cron or new resources were created. The main preview still reports the guard release and refuses anonymous access.

This closes the bounded hosted verification of the assisted setup flow, not production approval or validation of real two-channel delivery. A safe real operator procedure and a separately reviewed release remain required. The previous iPhone pilot was not repeated.

**Implemented and verified locally in QA mode, not enabled on the main preview.** The prior candidate required an active legacy session and an existing offline emergency code. The opt-in assisted path supports an existing signed-out member or owner even if they never had a code. It does not require the rejected password KDF, open registration, or use an email-only login. The previous session-plus-code flow is unchanged.

## What is implemented

- The existing protected preview gate still applies. The form is visible only when both the existing disposable passkey policy and `PASSKEY_ASSISTED_ENROLLMENT=qa-v1` are active. The main preview configuration is unchanged.
- A trusted operator must independently verify the existing account holder and deliver two independent 256-bit codes through separate, previously established channels. A single channel, a newly supplied destination, or identity claimed by email is insufficient. The operator-side QA helper is restricted to fictional addresses and the disposable realm, with no public or authenticated web issuance endpoint. It does not contact anybody. Do not ship that helper as authorization to issue real grants.
- Migration 0012 adds one short-lived grant per existing account, storing only a domain-separated combined proof digest, the exact realm, and the expiry. Redeeming both codes consumes the grant and issues a five-minute, enrollment-only session in the same D1 transaction. No legacy password hash, recovery fields, workspace or other account is rewritten. Passkey verification is still required before workspace access; acknowledgement of a newly saved offline recovery code is required before explicit activation.
- The grant is scoped to the active existing legacy account and same origin. It is invalidated by security-sensitive account changes, and any unused grant is cleared on the first verified passkey sign-in. An assisted replacement may clear an abandoned, unverified registration and revoke only its enrollment authority. It cannot overwrite a verified credential or a passkey-only account. Lost setup responses are handled by an independently verified reissue, not by making a consumed grant reusable.
- The new forms use POST; JS clears both setup code fields before the request. No codes are stored in the browser by this feature or printed in receipts. The private application source-promotion block remains intact.

## Verification

From `sidekick/`, use the locked root and `qa/passkey-runtime` dependencies:

```sh
node --test tests/passkey-assistance.test.js
node scripts/check-passkey-assistance-runtime.mjs
```

The bundled app and self-hosted script passed 23 checks using real local workerd HTTP dispatch and D1 with fictional owner and member accounts, no provider calls. A combined regression run passed 100/100 tests. Tests include missing/same/wrong codes, replay, simultaneous redemption, expiry, wrong realm, protected entry/limits, transactional fault rollback, abandoned enrollment reissue, verified-key and passkey-only boundaries, activation, and byte-for-byte preservation of fictional account/workspace rows. Local workerd is not hosted Free-plan CPU evidence or independent security acceptance.

## No promotion yet

The next step is a dedicated disposable-hosted rehearsal of the exact next artifact (including 0012, browser flow and per-route CPU). Preserve existing pilot/recovery receipts. Before enabling anything for real accounts, verify a private, accountable operator process for separate proof delivery, independently verified identity, issuance/revocation, and what to do when an existing account cannot be reached. A two-code system is only as strong as its independent delivery and identity process. Do not enable a global transition if any existing account lacks a safe continuity path. Maintain the same-realm rollback rules and scope the real candidate separately. No change to original preview, records, Cloudflare plan, anatomy, Stripe or billing.
