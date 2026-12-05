# Privacy register and outage guardrails

Development changes only. No hosted operation, real record, notification, or
monitoring integration was changed. These changes do not perform or attest to a
legal rights response or prove hosted alert delivery.

## 6. Make the owner's retention and request operations harder to misapply

The authenticated owner register accepts exact, distinct inputs for reviewing
or closing a request and for clearing expired register rows. Mixed actions,
unexpected fields, and malformed references are denied before a DB query.
Marking a request closed still only changes the register; it neither erases a
workspace nor sends a reply. Keep the existing independent operating checks
in [PRIVACY-OPERATIONS.md](PRIVACY-OPERATIONS.md).

The existing expiry control now deletes only rows both marked closed and
carrying a closure date strictly older than the three-year cutoff. It returns
the actual number affected by that same write, not an earlier estimate. Replay
after a successful purge returns zero. The cutoff cannot roll into March in a
short February. This is the existing register retention setting, not a new
requirement for customer data, supplier records or backups. The public fallback
uses the branded support alias; owner storage failures ask the operator to
refresh the register before retrying rather than to email its contents.

## 7. Reduce false account outage alerts and cover relevant missing routes

The fixed outage signal includes plan and trial storage issues and supported
account/passkey routes, with a strict path allowlist. Unknown account URLs can
get a generic 503 when storage is absent, but no longer emit an account outage
signal. The log remains only `service` and `status`; no user details, query,
URL, route parameter, response body or request content. Disabled billing and
ordinary errors are still excluded. This is a log classifier, not an external
alert or uptime monitor.

## Local verification

```sh
node --test tests/privacy-operation-guardrails.test.js tests/privacy.test.js tests/operations.test.js tests/support-ops-rehearsal.test.js
```

19 checks passed, using fictional SQLite data and the actual local gated preview
entry point; no remote D1 operation was performed. The unchanged tests plus
five new regression checks cover the new operations, replay, exact boundary,
safe error messages and absence of identifying diagnostics.
