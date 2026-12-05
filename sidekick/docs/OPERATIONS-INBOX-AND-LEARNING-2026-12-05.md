# Privacy inbox pagination and learning availability signals

Development-only change; no hosted release, real owner register, email,
external alert delivery, or medical review was involved.

## Owner queue beyond 50 open requests

The oldest-first register now takes its page and open count from one database
statement and orders by receipt time, then unique request reference. It no
longer gives an inconsistent count if the queue changes between database
queries. The original signed-in owner GET still shows up to 50 open requests
and returns `{requests,totalOpen,nextCursor}`. The cursor is `null` at the end.

An authenticated owner can request a subsequent page with same-origin JSON
POST to the same admin endpoint: `{action:"list",cursor:nextCursor}`. Use the
returned cursor as-is inside the request body; never put it on a URL or in a
log. Paging itself is read-only. Closing a row does not invalidate its page
marker. Each page is a fresh read, not a multi-page frozen snapshot; refresh
the first page to pick up new or backdated intake. The ordinary member-only
list and privileges are unchanged. This does not extend the legal response
window or automate anything in [PRIVACY-OPERATIONS.md](PRIVACY-OPERATIONS.md).
The owner UI still uses the existing first-page view unless the subsequent-page
action is wired separately.

## Fixed signal for learning availability failures

An actual 5xx from a catalogued study unit or teaching pack GET can now emit
`{"service":"learning","status":503}`. It does not record the selected unit,
query, cookie, account, or error text. Misspelled routes, wrong methods, and
ordinary subscription denials don't produce this signal. Operator triage can
compare the known intact free sample with paid-content entitlement storage;
never request personal study material or advertise an external alarm from this
local log alone.

## Verification

```sh
node --test tests/privacy-inbox-pagination.test.js tests/learning-outage-operations.test.js tests/privacy.test.js tests/operations.test.js tests/privacy-operation-guardrails.test.js tests/support-ops-rehearsal.test.js
```

24 tests passed. Five new tests cover 103 fictional queue records with tied
timestamps, closure between pages, rejected inputs, exact route matching and
an injected learning-store failure through the actual local preview entry.
