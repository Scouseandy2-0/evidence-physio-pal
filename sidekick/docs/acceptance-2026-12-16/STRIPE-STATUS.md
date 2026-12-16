# Stripe acceptance reconciliation — 16 December 2026

The saved 11 December handoff explicitly records the **remaining authorised sandbox lifecycle complete**. Do not run it again merely to replace the honest partial monthly receipt.

| Requirement | Retained actual evidence | Limit |
|---|---|---|
| Monthly first term/renewal | Genuine provider invoices and signed events, exact replay; Paid immediately before expiry and Free at expiry | Original monthly run stopped at terminal transport observation and stays labelled partial |
| Annual term/renewal | Completed genuine annual clock/invoices/signed events | Exact sandbox and old run scope only |
| Failure/recovery | Genuine failed invoice → Free; same invoice paid → signed Paid restoration | Not a production configuration/key-gate run |
| Cancellation/terminal expiry | Annual provider cancellation readback + signed deletion + Free; fixture cleanup verified | Shared DELETE transport correction resolves earlier observed CLI parsing cause; no retroactive claim that monthly terminal readback occurred |
| Entitlement/isolation/Free record access | Existing local handler, membership, account-isolation, downgrade/export suites retained in1,102-pass source receipt | No new hosted/native/customer result |

`worker/billing.js`, `worker/membership.js`, the local signed handler and CLI transport are byte-identical to the accepted annual checkpoint `84a11f99bb5bb25173bcae9fbe5627031f51c133`. Exact hashes and receipt reconciliation are in `../../qa/evidence/acceptance-2026-12-16/stripe-reconciliation.json`. There is no technical cause to repeat the completed provider lifecycle now.

Remaining: the production `billingAPI` configuration/key gate has not been accepted on this successor, genuine independent security review is absent, and an older lost OAuth refresh grant needs owner review using the already saved application/account/time-window record. Current-session logout/revocation was reported without warnings; independent replay of the old token was not performed. Do not read credential files, retry passkey authentication or create another key to resolve that administrative review.

The separately prepared fenced billing-reliability patch has29 focused checks but adds `0013_billing_reliability.sql`; it is not integrated or approved. Keep it deferred. No new migration, policy, entitlement, live billing, price/trial or credentials change. No Stripe execution requested in the current owner brief. A future production test-gate decision must name exact sandbox, handler/configuration and scope separately; live billing stays disabled.
