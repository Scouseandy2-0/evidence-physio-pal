# Native preview form origin fix — 2 December 2026

**Deployed:** `e4c4afc8-b4b3-45d3-a410-c60c31c459f1`, source `1c1e0fc4e9fdc1a4e1f6181ef3c3bd6ab3e5cada`, created 2 December 2026 at 15:27:26 UTC. Authenticated dashboard confirms 100% traffic.

## Fault and reproduction

The owner reported Safari repeatedly displaying “Open the sign-in page directly and try again.” on the preview password form. This message is returned before password verification when the request-origin check fails.

A real local Chromium navigation against the actual preview entry reproduced the same message: the login page had `Referrer-Policy: no-referrer`, and its native form POST sent `Origin: null` with `Sec-Fetch-Site: same-origin`; the unchanged request-integrity guard rejected it with 403. The earlier synthetic-request tests supplied an origin themselves and the accessibility sweep did not submit a native form, so neither caught this interaction. The user's actual Safari request headers were not collected.

The Fetch standard permits this null Origin behaviour for native form submissions under no-referrer. References: https://fetch.spec.whatwg.org/ and https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Referrer-Policy .

## Change and preserved protections

Only the three native-form paths (`/__preview/login`, `/__preview/account/login`, `/__preview/account/register`) now use `Referrer-Policy: same-origin`. Their direct HTML renderers also set that policy. All other preview responses retain no-referrer. Same-origin preserves the provenance of local form POSTs while sending no Referer to another origin.

The fix does not accept `Origin: null`, relax cross-origin checks, add CORS, alter CSP, change cookie flags, remove passwords, bypass the limiter or change account/session/entitlement rules. No schema or asset change is required. The preview stays closed to public registration and payments.

## Verification

- 319/319 Node tests pass; syntax, both builds and both packaged Worker checks pass.
- The existing cross-origin regression now also rejects an explicitly null Origin even when Fetch Metadata claims same-origin.
- A new route regression verifies the exact policy, form, CSP, no-store and absence of CORS on all three native-form pages behind the preview gate.
- `scripts/check-browser-preview-auth.mjs` submits real native forms against the packaged Worker, with fictional credentials/storage and no CSP bypass. Its six checks cover wrong-password rejection, successful outer-gate authentication/cookie/account redirect, account credential validation, invalid-invite rejection, no external Referer and hostile-origin rejection without consuming the limiter budget. All six pass in Chromium 158.0.8127.0. Machine-readable evidence: [browser-preview-auth-2026-12-02.json](browser-preview-auth-2026-12-02.json).
- CI now installs a separate optional Playwright runtime and requires the native-form browser regression after building the actual preview package. The application dependency lockfile is unchanged.
- Public hosted verification now expects same-origin only on the three native-form paths and keeps all other privacy/security assertions. It must be rerun after deployment.

## Deployment route

This is a Worker-only fix: no browser asset changed from source `85ea8f9`. The direct dashboard route was attempted without changing editor contents: Quick Edit Upload did not expose a file chooser, and browser policy rejected loading the local module file. No dashboard deployment was made. Use the reviewed Mac bootstrap to deploy this source and its existing assets together; it preserves the current preview configuration and captures private exports again. There is no new database migration or password change in this fix.

Validated packaged module SHA-256: `37bc4cde7b868081ff4d374f2df19da85b2a05bb66c29626bbc7ee09c1325d32`; size 150,119 bytes. The known rollback version is `61b91dfc-05bd-40f7-a07f-a28009bf3d87`. Retain the database's existing owner guards.

Actual Safari sign-in and owner-record acceptance remain to be observed after the hosted fix. Do not claim a physical Safari result from Chromium testing.

## Hosted confirmation

The owner ran the Mac bootstrap with source `1c1e0fc4e9fdc1a4e1f6181ef3c3bd6ab3e5cada`. Supplied output confirms 319/319 tests, both builds and packaged checks, no pending migrations, valid private exports and unchanged owner workspace hash/revision. No asset files changed. Private evidence is in `~/Documents/PhysioSidekick-Backups/20261202T152701Z-1c1e0fc/`.

The immediate hosted check returned the prior no-referrer header and the runner stopped after deployment. A subsequent independent complete 16-check pass succeeded without changing or redeploying code. Separate GET checks now confirm same-origin on all three authentication routes, no-referrer on the public manifest and no-store throughout. Rollout propagation is a plausible explanation for the initial stale response; the precise cause was not established. Do not describe the initial check as a passing run.

The authenticated dashboard independently shows `e4c4afc8`, the exact deployed source message and 100% traffic. Verification completed 2026-12-02T15:31:57.084135+00:00. No additional Terminal run is needed for this fix.

Reload the Safari sign-in page before entering the password, because an already-open document retains the old policy. Actual successful owner sign-in and record acceptance on Safari remain user verification; Chromium and header checks do not establish them. The earlier module digest is a local QA artifact hash, not a checksum claim for the Mac-built deployed module.
