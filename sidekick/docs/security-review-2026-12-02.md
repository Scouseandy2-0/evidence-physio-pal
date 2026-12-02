# PhysioSidekick preview security review — 2 December 2026

Current update: [Owner clinical/security sign-offs](owner-signoffs-2026-12-02.md) are approved by Andrew Lockhart on 2 December 2026 for the non-anatomy protected preview. BESS deployment accepted; live release label verified and 19/19 public checks pass. Earlier pending-owner-approval/deployment statements below are historical. No independent external review or penetration test is claimed.

Current addendum: [review follow-up](review-follow-up-2026-12-02.md). This earlier checkpoint is historical: emergency/owner-email recovery now exists, and the password-hashing work factor remains a public-release finding rather than an OWASP-compliance claim. Latest validation is 342 tests.

Scope: the dedicated Cloudflare Worker preview `physiosidekick-preview`, its D1 database `physiosidekick-preview-db`, the preview password gate and the invite-only account layer. This is a developer security review of the private preview, not a penetration test, certification or production assurance. The Sites application, Project Sherlock, the legacy Physio Pal application and any billing provider were not changed or tested.

## System boundary

- Public entry point: `https://physiosidekick-preview.theconfidentphysio.workers.dev/`. No custom domain, Cloudflare Access application or public commercial route is configured.
- Every application, API and protected anatomy asset is behind the preview password gate. Only branding assets (manifest and icons) are public.
- In `ACCOUNT_MODE=multi`, a second account session is required after the preview gate. In `single`, the fixed `preview-owner` identity is used as the rollback.
- Data is stored in the dedicated preview D1 database. No production or legacy database is attached.
- Billing endpoints are hard-disabled in the preview; no Stripe secret, checkout, webhook or paid feature is active.
- The preview is intended for fictional or non-identifiable test data only. No identifiable patient information should be entered.

## Controls reviewed

### Access and sessions

- Preview password gate with a minimum configured password length and a signed HMAC session cookie. The cookie is `__Host-`, `HttpOnly`, `Secure`, `SameSite=Strict`, path `/`, and expires after 12 hours.
- Account session cookie is `__Host-psk_account`, `HttpOnly`, `Secure`, `SameSite=Lax`, path `/`, with a 7-day absolute expiry. Raw account tokens are returned only in the cookie; JSON responses expose timestamps, never the token or hash.
- Account sessions are stored as SHA-256 token hashes. Logout revokes the row. Password changes revoke all other sessions. Owner disable revokes the reviewer's sessions. Preview-gate logout also revokes and clears the account session.
- A missing, expired, revoked, disabled or tampered account cookie never falls back to `preview-owner`. The fixed identity is injected only in `single` mode or after a valid account resolution in `multi` mode.
- The last active owner cannot be deleted or disabled. Owner removal is refused when only one active owner remains.

### Account and invite handling

- Accounts are invite-only. Invite codes are random 24-byte values stored as SHA-256 hashes, single-use, expiring and optionally bound to one normalised email address.
- Passwords use PBKDF2-HMAC-SHA-256 with a per-account random salt and 100,000 iterations, the maximum accepted by the current Workers WebCrypto implementation. Stored iteration counts outside the supported range fail closed.
- Password policy requires 12–128 characters, at least four distinct characters and a value different from the email address. Unknown-email logins run a dummy PBKDF2 derivation to reduce obvious timing differences. A disabled account's status is disclosed only after the correct password is verified; a wrong password returns the same generic 401 as any other mismatch.
- Display names are length-bounded and control characters are removed. Emails are trimmed, lower-cased and format-checked. Account lookup and creation are parameterised.
- Owner-only routes list accounts and invites, create/revoke invites, and disable, re-enable or delete reviewers. Reviewer requests to owner routes return 404.
- Account deletion removes the workspace, membership, sessions and unused invites, anonymises used-invite email/account linkage and privacy-register rows, removes the account row, and protects the last owner. Used-invite audit rows created by a deleted owner have their creator replaced with a random `deleted:` tombstone.

### Request integrity and browser controls

- State-changing JSON and HTML-form routes require a same-origin `Origin` or an explicit same-origin/none `Sec-Fetch-Site` signal. Cross-origin requests are rejected.
- Request bodies are bounded (8 KB JSON, 4 KB preview form) and read through a size-checked stream. JSON must be an object. Redirect targets are restricted to the same origin and cannot return to the preview gate routes.
- Responses set `Cache-Control: no-store, private`, `Vary: Cookie` where appropriate and `X-Robots-Tag: noindex, nofollow`. Public branding assets also set `Referrer-Policy: no-referrer`.
- Security headers: CSP with `default-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'` and `form-action 'self'`; one-year HSTS; `X-Frame-Options: DENY`; `X-Content-Type-Options: nosniff`; COOP/CORP `same-origin`; `X-Permitted-Cross-Domain-Policies: none`; a restrictive Permissions-Policy; and no CORS allow-origin header.
- Public asset routing is an exact allow-list. Path normalisation and encoded dot segments are covered by regression tests so a public asset path cannot become an API bypass.
- The preview login and account login/registration/password/deletion routes use the Cloudflare rate-limit binding at five requests per 60 seconds per hashed connecting IP. The limiter fails closed if the binding is absent or errors. The key does not include the submitted email, so changing the email cannot reset the budget.

### Data, deployment and supply chain

- The preview D1 database is separate from Sites and Project Sherlock. Schema changes are reviewed Drizzle migrations; the accounts migration was applied only after a pre-migration export.
- Pre- and post-migration D1 exports restored into in-memory SQLite. The existing `preview-owner` workspace stayed at revision 8 with an unchanged data hash. The reusable verifier is `npm run verify:backup`.
- Secrets are Cloudflare secrets and are not committed. The repository contains no Stripe secret, preview password, account password or session token. Local `.env`, `.env.*`, `.dev.vars` and `.dev.vars.*` files are git-ignored.
- `npm audit` and `npm audit --omit=dev` report 0 vulnerabilities after a scoped override of the legacy loader used by `drizzle-kit`. The override and its limits are documented in [dependency-advisories-2026-11-30.md](dependency-advisories-2026-11-30.md).
- The preview build is checked with syntax, full-suite, production and preview builds and packaged-Worker verification. A read-only hosted check asserts gate redirects, security headers, no CORS, spoofed-identity rejection, account-page gating and secure cookie clearing.

## Verification evidence

- 306 automated tests pass with zero failures/skips, including account, preview-auth, preview-entry, security-header, workspace-isolation and deletion tests.
- Hosted account flow: 18/18 checks passed on deployment `633f47f3-0cd2-40a6-8273-a9bdf9d7ef08`. Follow-up deployment `1a87c61a-b07b-4ec9-9afb-a8fdd8abeba2` passed the public 16/16 check; the disabled-owner removal fix is covered by a unit regression.
- Hosted preview-logout flow: 3/3 checks passed, including both cookies cleared, session revoked and old cookie rejected.
- Public read-only hosted checks: 16/16 passed, including CSP/HSTS/frame/COOP/CORP/Permissions-Policy, no CORS, spoofed identity denial, account-page gating and secure cookie clearing.
- Pre- and post-migration D1 exports restored; workspace revision 8 and data hash unchanged.
- `npm audit` and `npm audit --omit=dev`: 0 vulnerabilities. `drizzle-kit check` passes and `generate` reports no schema changes.

## Residual risks and open evidence

- No independent penetration test, code audit or Cloudflare configuration review has been completed. This review is developer self-assessment.
- The preview uses one shared password plus invite-only accounts. There is no MFA, general email verification, general-user email reset, breached-password check or login notification. Emergency and owner-only email recovery were subsequently implemented; see the current addendum.
- There is no Cloudflare Access application, custom domain, WAF/bot-management rule or provider-level IP allow-list. The `workers.dev` hostname remains the public entry point.
- The Cloudflare rate limiter is approximate and location-scoped. Distributed attacks, IP churn and shared-IP false positives remain possible. Actual limiter exhaustion has not been tested against the owner's live login.
- Provider logs, analytics and backups are outside the application's control. D1 Time Travel restore into a separate live database has not been tested; the restore evidence is an in-memory SQL import check. Application-level deletion is not proof of provider backup erasure.
- No security monitoring, alerting, log push/SIEM integration, incident-response exercise or secret-rotation drill has been completed.
- Session security depends on the browser and on the absence of XSS. CSP reduces risk but no independent XSS review or CSP report-only rollout has been completed.
- Static assets under `web/` include licensing and provenance documents. They contain no secrets today, but future files must be reviewed before being placed in that directory.
- Password policy is length/character based, not entropy based. It does not check known-breached passwords.
- The preview must not hold identifiable patient data. No real-device, VoiceOver, clinical, anatomical or legal approval is established by this review.

## Recommended before wider or paid use

1. Put the preview behind Cloudflare Access or an equivalent identity-aware proxy, with a custom domain and a documented allow-list.
2. Add MFA, email verification and a safe account-recovery route; remove the shared preview password or rotate it for each reviewer cohort.
3. Commission an independent penetration test and Cloudflare configuration review, including rate-limit, cache, asset-routing and session tests.
4. Add provider log retention/erasure evidence, a D1 Time Travel restore drill, alerting and an incident-response exercise.
5. Add dependency monitoring and a scheduled audit, and re-check the `drizzle-kit` loader override on every upgrade.
6. Keep billing disabled until the Stripe sandbox, merchant, tax, refund, webhook and entitlement gates are separately approved.

This document records controls and residual risk; it does not certify the preview as secure, compliant or ready for commercial use.


## Continuation: transactional account safeguards

Developer continuation from `3f0d2d8`, 2 December 2026. Invite registration now creates the account and consumes the invite in one D1 batch transaction, rechecking availability, expiry and email binding after password hashing. An unavailable transactional adapter fails closed. Failed transactions return a generic storage error.

Migration `0004_owner_guards.sql` adds SQLite triggers that prevent disabling, demoting or deleting the final active owner at mutation time. The existing application prechecks remain for readable errors. A trigger rejection during the transactional deletion batch rolls back workspace/membership/session deletion as well. Apply the migration to the dedicated preview before deploying this source; it has not been applied remotely by this continuation. These guards do not replace independent security review.

Regression evidence: 312/312 full-suite tests pass, including simultaneous invite use, revocation/expiry during registration, transaction rollback, direct final-owner mutations and stale precheck rollback. Syntax, both builds and both packaged Worker checks pass. `npm audit` reports zero known vulnerabilities. Existing hosted public security checks pass 16/16, separately from these undeployed changes.
