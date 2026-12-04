# Passkey account closure candidate — 4 December 2026

Source/UI implementation and local acceptance only. NOT deployed. The hosted
recipient wrapper remains the separately pinned 849b04c build; its allowlist
cannot forward account closure. Main source promotion remains blocked.

## Behavior

The candidate passkey page now offers explicit permanent closure after export
and fresh passkey verification. It requires exact DELETE confirmation and a
verified passkey-only session authenticated within five minutes. This follows
the existing recent-authentication policy; it is not a new action-specific
WebAuthn ceremony. Password, email, enrollment and recovery authority cannot
substitute for verified passkey access. The client clears private fields and
prevents further actions after the server confirms closure.

The new `/api/account/passkeys/close` route exists only behind the candidate's
existing QA policy. The normal preview configuration cannot enable it. Billing-
linked accounts are refused until a separately reviewed settled-billing closure
workflow exists; no provider request, cancellation or payment is attempted.
The last active owner is protected by the existing mutation-time DB trigger,
including concurrent closure of two owners.

`worker/passkey-close.js` rechecks account, epoch, session, credential, recent
verification, disabled state and billing linkage in the first DELETE of a D1
batch. The following scoped cleanup statements run only once that account is
absent. Any statement failure rolls back the deletion and passkey triggers.
There is no nontransactional fallback. A refused mutation leaves the existing
account and its data intact. D1 includes trigger effects in change counts; the
runtime check caught and corrected the initial exact-one success assumption.

Closure removes workspace, membership row, sessions, publication budget, pending
invitations and passkey/recovery/grant authority for the target only. Used invite
and privacy-request audit rows are retained with tombstoned linkage and no
contact email, consistent with the existing account-deletion behavior. Another
account's records stay unchanged. Provider backups and retained audit records
are not represented as instantly erased, and this does not settle legal retention
or billing policy. Existing owner credentials/recovery/records were never used.

## New evidence

- 7/7 closure handler/transaction tests: success/scoping/audit minimization,
  confirmation/origin/authority refusal, last-owner race, authorization changing
  before the batch, full rollback on cleanup failure, billing/storage refusal,
  and inability to enable through ordinary main configuration.
- 1/1 closure browser-DOM test: explicit confirmation, no premature request,
  field clearing and disabled actions after success.
- 6/6 local workerd/D1 checks of the bundled closure form/client and actual
  transactional semantics, including last-owner protection and fault rollback.
  Authority was seeded in ephemeral fictional fixtures; no device/provider use.
- 17/17 affected local `tests/passkeys.test.js` regression groups passed after
  changing the router/manage path. Completed hosted assistance and iPhone checks
  were not rerun.

Commands:

```sh
node --test tests/passkey-close.test.js tests/passkey-close-ui.test.js
node scripts/check-passkey-close-runtime.mjs
node --test tests/passkeys.test.js
```

No new migration, hosted account deletion, real-user contact, live billing or
normal preview change. Exact future release packaging, new-route hosted CPU and
appropriate staged acceptance are still required before promotion.
