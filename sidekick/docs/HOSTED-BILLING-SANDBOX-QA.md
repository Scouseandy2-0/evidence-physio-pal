# Hosted Stripe sandbox QA

This is a disposable QA shell around the real app billing and membership handlers, not the private preview or a production build. It is deliberately not referenced by the main Wrangler configuration. Local guard tests do not establish a hosted pass. Keep the paid release off.

## Already done

The £7.99 monthly provider Checkout and cancellation, sandbox account and both catalog prices, and 9/9 real sandbox-to-localhost webhook checks do not need a rerun. The £79 annual app-handler Checkout and return, real signed webhooks on the hosted fixture, and Customer Portal opening and return all passed on 4 December 2026. This shell exercises the same server handlers but does not claim full app front-end acceptance.

## Bound the deployment

1. Verify the exact existing sandbox using its named CLI profile `physiosidekick-qa`: the account response must be the expected PhysioSidekick sandbox and the balance response must have `livemode:false`. Require a restricted test-mode key for the same sandbox; existing prices must be the active GBP 7.99/month and GBP 79/year inclusive recurring prices. Require the selected active, test-mode portal configuration. Stop before provisioning if these do not agree. Do not reuse the live connector account.
2. Generate a fresh 24-hex-character run ID, independent random 64-hex-character controller token and database marker, and a deadline no more than four hours away. The exact Worker name is `physiosidekick-billing-qa-` plus the first 12 run-ID characters, under the existing `theconfidentphysio.workers.dev` subdomain. Use a new same-named disposable D1 database with a `-db` suffix. Record its full ID locally; never target the original preview or a passkey QA database.
3. In this new DB only, apply `drizzle/0001_clean_lilith.sql` and create `billing_qa_guard(run_id TEXT PRIMARY KEY, marker TEXT NOT NULL)`. Insert the exact fresh run ID and marker only after verifying the new database UUID. Do not seed a real account or apply account/owner migrations.
4. Start from a new temporary Wrangler config, not the repository's default one. Point it at `qa/stripe-hosted-entry.js`, use Node compatibility and the same compatibility date as the current app, bind only the new D1 as `DB`, disable Version URLs, do not add a cron or any other routes, and set `QA_MODE=stripe-hosted-fixture-v1`, the exact origin/run ID/deadline, `ACCOUNT_MODE=multi`, `PREVIEW_OWNER_ID=unused-fixture-admin`, the exact sandbox/catalog/portal IDs, and `STRIPE_MODE=test`. The two billing flags are true in this disposable Worker only. Set both tokens/marker and the Stripe key/signing secret by protected input to the Cloudflare secret store. Never put them in command arguments, chat, GitHub, evidence or version labels. Until the destination is created and the exact signing secret is installed, the Worker should fail closed.
5. In Stripe's verified sandbox, set an endpoint on this Worker only, at `/api/billing/webhook`, for the billing adapter's accepted event types. Pin its API version compatibly; use that endpoint's signing secret, not the CLI forwarding secret. Check unauthenticated Checkout/Portal and unsigned webhook are rejected, and that the public return page contains no state or records. Account and test-mode checks must be true before a fixture send.

## Execute and clean up

- Authenticated requests carry `Authorization: Bearer <controller secret>` over HTTPS via protected input, and the exact `Origin` for POST. POST `/api/billing/checkout` with `{"interval":"annual"}`. Read the new Checkout session from the sandbox to confirm amount, annual price, test mode and the exact hosted return origin. An immediate retry should reuse the same open session. Never follow a non-Stripe checkout link or enter a real card.
- Complete the test Checkout using Stripe's documented test card and fictional details. Returning to `/#plans` must not grant access on its own. Confirm Stripe records signed webhook delivery to the exact hosted endpoint and the authenticated `GET /api/membership` changes from Free to Paid. A localhost forward is not hosted evidence.
- POST `/api/billing/portal` with the same fixture authentication. Confirm it opens the same sandbox customer, test-mode management and returns to the exact hosted origin; do not open a live portal or change unrelated configuration. If exercising cancellation, use the one fixture subscription, then confirm the real signed hosted event and expected entitlement.
- Disable/delete the exact sandbox webhook, clean up only the fixture subscription/customer and test resources, then confirm the Worker and D1 are gone. Preserve redacted counts, timestamps and observed feature results rather than raw Stripe IDs, credentials, URLs with session tokens, checkout details or payloads.

Local guard validation:

```bash
node --test tests/stripe-hosted-entry.test.js
npx esbuild qa/stripe-hosted-entry.js --bundle --platform=browser --format=esm --target=es2022 --external:node:crypto --outfile=/tmp/sidekick-stripe-hosted-fixture.mjs
```

## Mac launcher

From the `sidekick` directory on the development branch after `npm ci`:

- `node scripts/run-hosted-billing-sandbox.mjs --preflight` checks the existing named Stripe CLI profile, catalog, and Wrangler access without creating anything. It does not request or read a secret from the CLI configuration.
- `node scripts/run-hosted-billing-sandbox.mjs --run` is the actual isolated hosted run. It uses the already authorised Wrangler session for the pinned account and asks for a **restricted test key** locally with input hidden. Never use a live key. The sandbox key needs Account, Balance and Prices read; Customers, Checkout Sessions, Subscriptions, Customer Portal configuration read and session creation, and Webhook Endpoints access for the exercise and cleanup. Charge reads may be needed for the optional risk-event handling, not to make real charges. It holds the key in process and passes the scoped secrets through a protected temporary file to the targeted Worker, then removes the file. Do not send the key in chat.
- Leave Terminal running. Complete the annual **test** Checkout in the browser, then check the test customer portal and return to the fixture when prompted. The script performs provider, hosted membership and cleanup checks. Share only the final PASS or STOP line, not any URL containing a Checkout or Portal session token. If you need to stop, press Ctrl-C once and leave Terminal open for cleanup; forcibly closing the window can interrupt cleanup.
- `node scripts/run-hosted-billing-sandbox.mjs --dry-run` builds the Worker with dummy local settings and never creates provider objects.

The launcher and guard tests passed locally, including the pinned Wrangler dry build. These local results are separate from the real hosted receipts below. Do not deploy it from the private preview workspace or reuse a production Cloudflare config.

The launcher now reuses an active marked QA portal (including one already created by an earlier attempt) or a suitable active default sandbox portal. It does not create, deactivate or edit portal configurations. If none is available, it stops before it creates hosted resources. Hosted Checkout failures print only an HTTP status, a fixed phase, and allowlisted provider error categories; they never print raw provider messages, request IDs, credentials, or session URLs.

The launcher independently matches the app-returned Checkout link against the open Stripe session for the tagged disposable test customer, with the annual amount, return origin and test-mode flags checked before opening it. Stripe URL path formats alone are not used to infer sandbox status. Cleanup allows a short propagation window after confirmed Worker deletion.

## 4 December hosted receipt and portal follow-up

The operator's v4 terminal receipt confirms the isolated hosted app created and reused
the £79 annual sandbox Checkout, returned to the hosted fixture, and unlocked Paid
after real signed Stripe sandbox webhook delivery. The run stopped at the launcher's
legacy portal URL check, before opening the portal. No cleanup warning was reported.
This is not a live billing test. The normal preview was not involved.

The published Stripe API example uses an opaque query-string session secret, not the
path suffix the previous launcher expected. Validate the Stripe session object
(test mode, exact customer, selected configuration and exact return URL), bind it to
the app's exact URL, and require the official HTTPS origin before opening it.
`--portal-only` uses the same app handler with a separate fictional customer and
disposable deployment, no subscription, no payment or webhook, and no modification
to the sandbox portal configuration. The subsequent hosted portal-only receipt confirmed Stripe accepted the session for the exact sandbox customer and return URL, the operator opened the portal and returned successfully, and the fictional customer and disposable Cloudflare resources were cleaned up. No payment, Checkout session, subscription, or webhook was created by this portal-only run. Invoice viewing and subscription changes were not exercised. No live billing or preview changes were made.
