# Operations readiness — 3 December 2026

Scope: source candidate and read-only inspection of the existing protected preview. No preview setting, owner record, credential or billing configuration was changed. This records operational evidence and gaps; it does not activate external alerts or certify security.

## Account-specific facts observed

The signed-in Cloudflare dashboard showed the following for the existing PhysioSidekick preview, rather than the disposable QA resources:

| Configuration | Observation | Practical limit |
|---|---|---|
| Billing readiness flags | Both false | Paid sales remain off; preview source also hard-disables billing routes |
| Worker logs | Enabled; 100% sampling; invocation logs included; persistence to Workers dashboard enabled | This is actual collection configuration. Log retention, access review and deletion/transfer handling still require evidence; do not assume the application controls all provider metadata |
| Traces / Issues | Both disabled | No provider issue detection or trace-based alerting claimed |
| Export destinations | No destinations available | No external log export or alert destination established |
| Worker placement | Default | Does not establish UK/EU-only Worker processing |
| Existing D1 location | Jurisdiction: None; Region: Western Europe | Region is not a jurisdiction restriction or UK/EU-only guarantee |
| Read replication | Disabled | No worldwide read-replica placement claimed |
| D1 Time Travel | Dashboard advertises past seven days; current database history begins 30 November | Read-only inspection only. No restore was attempted on the existing preview; the earlier completed restore exercise used a disposable DB |

No raw account screens, resource IDs, user records, provider secrets or log entries are included. Applicable account contract/DPA, subprocessors/transfers, provider log retention and mailbox/Resend evidence remain separate open items in PRIVACY-SUPPLIER-QUESTIONS.md.

## Support mailbox evidence

The Gmail connector returned the profile for the public support address shown by the app, and a read-only supplier-evidence search succeeded. The targeted search for Resend/Cloudflare messages mentioning PhysioSidekick, a DPA or data processing since 1 November returned no matches. This only describes that search; it does not establish that an agreement is absent. It does not verify account MFA, contractual coverage, monitoring, retention/deletion settings or a real support/rights-response exercise. No messages were sent, drafts created, mailbox settings changed or unrelated emails read.

## Implemented source signals

`worker/operations.js` emits `service_unavailable` with only a fixed service category and numeric 5xx status. It covers workspace, account/native account, publication, privacy and preview-gate responses. Both packaged app entry points call it. It never serializes a URL, query, account, request/response body, cookie, token or exception. Expected 4xx responses, arbitrary asset routes and deliberately disabled billing are excluded.

Existing `account_login_guard` and new `publication_budget` record fixed status/category fields only. Provider connection events use a fixed provider host and failure category. Application minimisation does not establish the content or retention of Cloudflare's invocation metadata. These changes have not been deployed to the existing preview.

## Proposed alert/response rules — not active

| Signal | Initial investigation threshold | Response |
|---|---|---|
| Account or workspace 5xx | Any observed failure; escalate if repeated within five minutes | Inspect exact release, DB binding, migrations and provider health. Keep pending local work; never clear a workspace to fix a save failure |
| Publication quota 503 | Any observed failure | Check migration 0008/storage availability before retrying. Do not disable the quota or enable direct fallback to conceal a storage failure |
| Publication/account 429 | Observe trend; repeated denials alone are not an outage | Check anonymous versus trusted-account scope and expected traffic. Do not log identities/queries or lift limits to make a test pass |
| Provider connection failures | Repeated failures across requests/providers | Compare provider health; retain explicit unavailable results. Never fabricate zero results or abstracts |
| Unexpected platform exceptions / CPU or memory limit | Any observed error | Preserve redacted release/time evidence, pause candidate promotion and reproduce on the disposable target |
| Billing 503 in the protected preview | Expected | No outage alert and no billing activation |

Choose and verify an operator alert destination, delivery channel and provider retention/access controls before calling monitoring operational. A threshold on paper is not configured monitoring; an email address is not a verified destination. No notification, supplier email, new service or account contract has been sent/created/accepted.

## Safe incident sequence

1. Record the affected release, time, fixed service category and status; omit portfolios, patient data, credentials and raw request content.
2. Preserve pending local work and existing access restrictions. Investigate provider health, storage/bindings and migrations without running restore or credential changes against the owner account.
3. Reproduce with fictional accounts in a disposable target; obtain a concrete fix/rollback candidate and affected checks. Use a verified backup and separate promotion process before any later existing-preview change.
4. Follow PRIVACY-OPERATIONS.md if personal data may be affected. A test failure alone does not establish a breach. Record the assessment and any necessary supplier/owner action privately.
5. Verify the fix and close the incident with exact evidence, residual limitations and cleanup. Do not treat silence from logs as proof of recovery.

## Completed simulated drill

`tests/operations.test.js` exercises a missing-quota-storage failure through the actual preview handler using fictional configuration. It confirms 503, a fixed quota-unavailable response code, the expected fixed log fields, no owner/query/cookie disclosure, and no outage signal for intentionally disabled billing. A pure response test confirms logging returns the exact original Response object. This is local signal generation and response handling, not provider alert delivery or a hosted incident exercise.
