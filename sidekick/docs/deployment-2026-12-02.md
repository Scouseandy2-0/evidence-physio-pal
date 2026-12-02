# Protected preview deployment — 2 December 2026

Status: current protected preview is `e4c4afc8-b4b3-45d3-a410-c60c31c459f1`, source `1c1e0fc4e9fdc1a4e1f6181ef3c3bd6ab3e5cada`, 100% traffic. See [the native sign-in hotfix record](login-origin-fix-2026-12-02.md) for 319-test/browser/header evidence and remaining Safari acceptance. Public launch, public registration and paid sales remain closed.

## Earlier deployment — 15:03:44 UTC

The record below describes the preceding 61b91dfc deployment, retained as the rollback target.

| Item | Verified value |
| --- | --- |
| Worker | `physiosidekick-preview` |
| Preview | https://physiosidekick-preview.theconfidentphysio.workers.dev |
| Deployment version | `61b91dfc-05bd-40f7-a07f-a28009bf3d87` |
| Deployed source | `85ea8f9d6784eee985371cf96b1823f2912f4186` |
| Branch | `review/opencode-2026-11-30` |
| Traffic | 100%, independently observed in authenticated Cloudflare dashboard |
| D1 | `physiosidekick-preview-db` / `c8e0f027-6af8-420a-891d-5a6bd80b1fbd` |
| Migration | `0004_owner_guards.sql` applied |
| Account mode | `multi` |
| Preview version URLs | Disabled in deployed configuration |
| Billing flags | Both false |
| Expected app release label | `2026-12-02-account-reflow` |

## Evidence

The owner ran the immutable-source Mac bootstrap on the MacBook. Supplied terminal output confirms 318/318 Node tests, zero failures/skips, zero known npm vulnerabilities, syntax checks, both builds and both packaged Worker checks passing before remote changes.

The runner saved pre- and post-migration SQL exports privately in `~/Documents/PhysioSidekick-Backups/20261202T150254Z-85ea8f9/`. Both exports restored successfully in local SQLite. The runner confirmed the owner workspace hash and revision were unchanged and both database guards existed before deployment. Raw SQL, credential files and signed export URLs are not copied into this repository.

Migration application returned success. A separate read-only query in the authenticated D1 dashboard independently returned `accounts_keep_active_owner_delete`, `accounts_keep_active_owner_update` and `0004_owner_guards.sql`; no account contents were read or modified for that check.

Wrangler uploaded the Worker and the changed `/help.js` and `/styles.css` assets together (60 other assets reused), preserving ASSETS, D1 and the five-per-minute rate limiter. Terminal output identifies the full version and source above. The authenticated dashboard independently confirms version prefix `61b91dfc`, the exact source SHA in its message and 100% traffic.

All 16 public hosted security checks passed on the MacBook and again independently from this workspace after deployment. Coverage: gate redirects, no-store/security headers, denied anonymous/spoofed-identity APIs and private assets, account pages behind the outer gate, public manifest and secure logout cookie clearing. These are unauthenticated checks, not account acceptance or penetration testing.

Independent verification completed: 2026-12-02T15:07:54.015021+00:00.

## Recovery and remaining acceptance

Previous traffic target was version prefix `10d2abec`, source `3f0d2d8`. The exact prior deployment history and Time Travel bookmark are in the private backup folder. Worker rollback and D1 restoration remain separate operations: an older Worker can run with the additive owner triggers retained. Do not restore a database merely to test recovery.

Still to verify in an authorised preview session: expected release label, existing owner records, account saving after reload, reviewer isolation/lifecycle and the real-device/accessibility/export scenarios. The migration/export evidence does not prove these UI workflows. Independent content/anatomical review, fuller anatomy, real Stripe sandbox, supplier/privacy/security and final release gates remain open. No comprehensive atlas, clinical approval or paid-launch readiness is claimed.

## Future runner privacy improvement

Wrangler's export command printed temporary signed database download URLs in the owner-supplied terminal output. Subsequent runner source redirects export output to private `before-export.log` and `after-export.log` files instead of the terminal. Its orchestration regression supplies a fictional signed URL and asserts it cannot appear in normal output. This runner-only change and documentation do not require another application deployment.
