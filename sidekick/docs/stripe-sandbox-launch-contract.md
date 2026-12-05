# Sandbox catalogue and portal launch contract

Run the regression locally with `node --test tests/stripe-sandbox-launch-contract.test.js` from `sidekick/`. It uses fictional provider responses only. The read-only `checkStripeSandboxLaunchContract` helper is for an operator with authorised sandbox access; no CLI invocation or provider setup is automatic.

Supply the independently approved sandbox account, monthly and annual **existing price IDs**, and the exact **portal configuration ID**, separately from the runtime configuration. Do not infer approved IDs from discovered prices by matching amount or from a portal being the default. Do not copy credentials or identifiers into GitHub receipts. Compare the selected portal's test mode, cancellation at period end without proration, invoice history/payment-method access and plan switching remaining off against the app's published cancellation wording. This deliberately fails when IDs are substituted, even if pricing is indistinguishable.

A pass means the selected configuration and cancellation promise agree. It does not establish payment, refunds, event delivery, live equivalence or release approval. No new price, portal configuration, Stripe setting, or deployment is needed for this check.
