# Five autonomous operator safeguards — 4 December 2026

Base checked: e0727fa054b935d4f8919d3dff7a93c78a268a06 on the requested branch.
Completed offline implementation/testing only. No hosted mutation, migration,
deployment, issuance, message, purchase or real account access in this batch.

## 1. Persistent operator job locking

`qa/operator-ledger.js` and `qa/schema/operator-ledger.sql` replace process-local
locking for a NEW offline rehearsal. SQLite BEGIN IMMEDIATE and a partial unique
index permit one open job per fictional account across separate connections and
operator restarts. Request references cannot be reused; version checks reject
stale operations. State and fixed-event audit updates are transactional: an audit
failure rolls back the state change. Tests use two connections to a temporary
on-disk database, removed afterwards. This is not distributed hosted D1 acceptance.
The schema is outside drizzle and was not applied to any hosted database.

The existing simulation operator still uses its prior process-local lock; it is
NOT silently wired to this ledger. Live grant issuance must be coupled atomically
to durable job ownership before activation. This ledger alone grants no access.

## 2. Expiry, ambiguous delivery and safe reissue

Expiry changes an open job to needs_reconciliation and retains its account lock.
It does not assume an uncertain transport failed or silently free the account for
another issue. Two distinct, job-bound, confirmed delivery receipts are required
to record delivery; queued/accepted receipts and stale versions are refused.
The receipt inputs represent trusted test-operator evidence, not authenticated
provider callbacks. No external adapter exists or is called.

Reconciliation needs current, exact-target, exact-job cleanup evidence before
ending a job. Reissue then requires a new request/approval and a strictly newer
identity check through the existing preflight. Terminal jobs cannot reopen and
backward timestamps cannot change state. Expiry/reconciliation RECORD intent and
evidence; this offline module does not revoke real grants, cancel a provider POST,
or prove actual cleanup. A live issuer must stop/revoke actual authority, obtain
private server/transport receipts and only then reconcile. No lease takeover or
blind retry is implemented. Codes are never minted or persisted by this ledger.

## 3. Server-receipt acceptance checker

`qa/release-evidence.js` refuses a user “done” assertion alone. Its cleanup checker
requires the exact existing QA target, fixture and job, observation no older than
five minutes (and not in the future), all five remaining-authority counters at
zero, preserved account fields and matching SHA-256-format unrelated-state
fingerprints. Completion also needs server-confirmed sign-in, activation and grant
consumption. It returns fixed error categories only, never echoes evidence.

This checks the consistency of a trusted private operator read; it does NOT
cryptographically authenticate caller-supplied receipts or collect live SQL.
A baseline fingerprint must be captured before mutation and compared to a fresh
read afterwards; arbitrary strings or claimed booleans are not server evidence.
The offline tests use fictional fingerprints and no hosted success is inferred.

## 4. Existing-account continuity assessment

The inventory checker classifies verified access, pending safe paths and blocked
accounts using a trusted private inventory. Every active account must have a
verified passkey on the exact selected realm with recovery acknowledgement;
at least one active owner must qualify. Session-plus-existing-emergency-code or
independently verified assisted-delivery paths remain PENDING, not migrated.
Wrong-realm credentials, missing channels and future verification times cannot
pass. Duplicate references, invalid inventories and disabled-only inventories
fail closed. Reports contain aggregate counts only, no account/contact details.

No actual account inventory was read in this batch. This does not resolve an
unreachable account, prove recipient identity or authorize main promotion. The
operator must confirm inventory completeness and freshness independently.

## 5. Immutable artifact integrity check

`node scripts/verify-passkey-release-artifacts.mjs` checks the pinned recipient
and maintenance bytes, hashes, declared size, Free compressed-size gate, exact
QA target, closed delivery/no issuer/no cron metadata, and unchanged source
promotion block. It always reports mainPromotionAllowed:false. Missing evidence
fails with a sanitized fixed error. Tampered bytes, manifest digest, target and
promotion flag are tested negatives. This is verification only; no deployment,
network, D1 access, provider call or secret read occurs.

The recipient deployment remains fdfd084c from source 849b04c, SHA-256
b9c42b20b2eab450f9157c305281d6e268d2a387a25fb6d18723fb260508733a.
The later closure source and this batch are not part of that hosted artifact.
Do not regenerate it and label the new bytes as the accepted deployment.

## Evidence and remaining gates

`node --test tests/passkey-release-operations.test.js`: **8/8 passed**.
The integrity command passed separately against the actual pinned files.
No completed hosted assistance, device, clinical, PDF/Word, Stripe or restore QA
was repeated. No app runtime or account route changed, so those suites were not
rerun. Temporary SQLite files were removed by test cleanup.

Still required: previously verified independent recipient mappings and senders,
real identity/approval evidence, reviewed live issuer/ledger/receipt integration,
private code delivery/redemption/cleanup, actual continuity inventory, exact new
release/CPU/migration/compatible rollback acceptance and supplier account evidence.
No current safeguard removes these gates. Main stays blocked, SMS disabled,
Cloudflare Free, anatomy paused and live billing off. Owner access and records
remain untouched. No owner input is required for this completed offline batch.
