# First five tasks — 4 December 2026

Selected owner release is live as 1f228fd3-ad93-4c26-a189-b078c9eb9eb7,
published 4 December at 20:53:27 UTC from immutable source 4a37bc9.
See owner-account-settings-live-2026-12-04.json. Existing owner passkey/recovery
setup is completed and retained. Tasks 1 and 2 are implemented and deployed;
task 4's platform-failure monitor is now enabled and delivery-accepted (see
operator-alert-delivery-2026-12-04.json). Tasks 3 and 5 retain external requirements;
handled app HTTP 5xx coverage remains outside this accepted platform rule.

1. Account experience implemented in the selected owner release. Normal app HTML
   loads a small same-origin enhancement: Passkeys & recovery appears in the
   account dialog and opens a separate tab, preserving current drafts. It hides
   blocked invitation/closure controls without removing existing DOM listeners.
   A scoped, read-only owner status endpoint exposes counts/booleans only.
   The owner security page has no invitation/closure forms and shows recovery
   readiness; merely viewing status never generates/rotates credentials or prompts
   WebAuthn. Existing keys, policy, sessions and recovery formats are unchanged.
2. A clean production entry, policy and pinned immutable guard now live under
   release/. Passkey identifier parsing and preview session verification are
   isolated from default password/account modules. The build audits its dependency
   graph and refuses worker/accounts.js, preview/auth.js or password-kdf.js. No
   tree-shaking annotation is needed to suppress the rejected KDF. Both bundle
   and owned source hashes are recorded. The historical build command forwards
   to this build; CI verifies source drift, artifact drift and targeted behavior.
   This is a selected owner-only path, not permission to merge/promote the whole
   engineering branch or lift the default source safety block. Automatic provider
   upload remains deliberately disabled. The selected pinned artifact was manually
   published through the authenticated provider editor with all three bindings
   retained; no database migration, owner reset or new enrollment occurred.
3. Invited-user recovery remains blocked before issuance. Existing durable issuer,
   identity/approval/revocation code and prior fictional acceptance are retained;
   no new codes are minted. The owner has now connected Resend, and read-only
   inspection works. The new mail.physiosidekick.com sending domain and support
   forwarding are now verified with one approved non-secret inbox test. No
   delivery webhook is configured; there is still no independent SMS sender or prior verified
   recipient/channel pair. Resend's published option to disable message-content
   storage is paid. Strict no-code-in-provider-storage delivery is therefore not
   accepted under the present constraints. New contact details are not proof.
   Do not enable public registration, owner reset or same-mailbox double delivery.
4. The actual Free Cloudflare account offers Workers Invocations, Workers Logs and
   Issues datasets. After the owner's specific approval, the platform-failure
   rule was created/enabled and read back: exact account/Worker, non-success
   outcomes, >=1, one-minute average/evaluation, repeat after one hour while active.
   Exactly one provider sample notification was received in the approved support
   inbox with SPF/DKIM/DMARC pass. No app failure was induced. See
   monitoring/physiosidekick-alert-plan.json and operator-alert-delivery-2026-12-04.json.
   This completes platform-rule setup and delivery acceptance, not all app error
   coverage. One-hour repeats are not proof of a global cap across new incidents.
   The existing logs are enabled at 100%, traces/issues disabled, no export
   destination or cron. Generic warn messages are not themselves Issues errors.
5. Supplier evidence advanced, not certified complete. Current official Resend
   documentation says its DPA is pre-executed at signup and an account copy is
   downloadable; US stored data, 30-day email/log retention and deletion limits
   are published. Initial authenticated connector inspection found no configured
   domains, two API keys (metadata only), no webhooks and one existing delivered
   app recovery email. Limits are 100 emails/day and 3,000/month; the tool exposes
   no plan name. The later new-domain activation is now accepted: sender verified,
   support alias forwards to verified Gmail, and the single non-secret test was
   delivered to the final Inbox with authentication passes. See the historical
   resend-setup-review-2026-12-04.json and current new-domain-email-live-2026-12-04.json.
   Existing application sender cutover is not part of this acceptance. The advertised security
   check failed with a server tool-not-found error; sanitised feedback was sent
   through the explicitly invoked Resend plugin. MFA, signed account Documents
   and actual retention settings remain unverified. No contract, provider
   account, paid plan or service was created or accepted.
   A limited Gmail supplier-agreement/domain-verification search returned no
   matches. That is not proof that agreements do not exist. A later all-dates,
   metadata-only Google check found an authenticated 14 November notification
   that 2-Step Verification was enabled. This supports historical MFA enablement,
   not current settings or a specific second factor. It found no account DPA copy.
   See google-supplier-evidence-2026-12-04.json. Profile/email ownership alone
   does not establish a business subscription, retention or processor terms.

## Concrete outstanding external requirements

- A private established recipient/verified-email mapping AND independent previously
  verified second channel/sender for a fictional delivery test. No raw codes in chat.
- Monitoring delivery approval and the platform-rule delivery test are complete;
  no further approval or repeat test is due for that unchanged destination/rule.
- The owner has registered physiosidekick.com. Its Free zone is active,
  auto-renew off, expiry 4 December 2027. DNS/sender verification, support
  forwarding and non-secret final-inbox delivery acceptance are complete after
  the owner's combined approval. See NEW-DOMAIN-EMAIL-PREFLIGHT-2026-12-04.md.
  Do not ask to approve or repeat those completed steps. The current app recovery
  sender remains until runtime-bound credential acceptance and rollback checks.
- A confidentiality path meeting the existing no-provider-code-storage rule
  without a paid service. Resend's documented storage-disable option is a paid
  add-on; do not purchase it or silently relax the rule.
- Remaining account evidence: signed Resend Documents, current MFA/retention,
  and support-mailbox security/contract configuration. No API keys or passwords
  in chat; no automatic Workspace/SMS/Cloudflare purchase.

## Evidence sources and limits

Actual UI/account inspection: Cloudflare Free monitor wizard and main Worker
settings; Gmail profile and narrowly scoped supplier search on 4 December.
Public supplier sources, reviewed 4 December:
- https://developers.cloudflare.com/workers/observability/logs/workers-logs/
- https://developers.cloudflare.com/notifications/monitors/
- https://resend.com/security/gdpr
- https://www.cloudflare.com/cloudflare-customer-dpa/
- https://support.google.com/policies/answer/9581826?hl=en-GB
- https://workspace.google.com/intl/en_uk/terms/workspace-personal-terms/

Cloudflare Observability pricing changed on 1 December: older Free log retention
figures must not be treated as current plan evidence. The actual account Plans
page now confirms Current plan Free ($0), seven-day retention, 0.5 GB/day
ingestion, pausing at the limit and resuming at 00:00 UTC, with alerts included.
A region label is not a jurisdiction guarantee. An @gmail.com address alone is not
sufficient to infer whether any Workspace Personal/business agreement applies.

No completed Stripe sandbox, clinical/device/export or restore QA was repeated.
No live Stripe, anatomy work, real-user contact, purchase or owner credential reset.

## Release verification

Before publication, GitHub Actions passed at 4a37bc9. Targeted tests passed:
6 owner-transition groups, 4 owner-settings tests, 8 packaged entry-navigation
checks and 8 packaged transition/maintenance checks. The last two groups were
run locally with fictional credentials and isolated D1; they do not represent a
new real-device enrollment test. Source/artifact integrity and forbidden-module
checks passed. No additional broad QA was repeated for this receipt-only change.

After publication, Cloudflare showed the new version Ready at 100%, ASSETS/DB/
PREVIEW_LOGIN_LIMITER bindings unchanged, and the anonymous /owner-setup route
returned the protected preview login with its stable next path. Read-only owner
metadata matched before/after: one enrolled key and one previously authenticated
key, legacy mode/epoch 0, both recovery markers and original recovery configured,
original account update marker unchanged, one same-epoch verified session row,
one enrollment session row, zero unexpired owner/main-origin challenges, and
one workspace at revision 8/length 321. Session-row counts include historical
rows and are not evidence that an enrollment session remains active. No secret,
workspace contents, token, key ID or recovery digest was selected.

## Next operator action

No repeat owner enrollment or personal device checklist is due. Batch the
remaining requests: a private established pair of independent verified delivery
channels/senders, and authenticated read-only supplier-account evidence.
The alert destination/test is already authorised and delivered; do not ask again.
The owner reported that the cloud browser handover does not work and requested
Google/web access instead; that handover is cancelled. The Gmail connector works,
but connected Chrome requires an originating extension-enabled browser context
which the present chat does not supply. Public web access confirms that Resend's
signed account document requires login; it cannot disclose current private
account settings. The user subsequently selected Resend in this conversation;
its authenticated connector is now working. Do not repeat the old request to
install/connect it, supply an API key or use the failed cloud handover. Continue
through its available read-only tools and preserve their limits: no MFA/account
document result was obtained, and historical mail does not prove current settings.
No new account, contract, upgrade or security-setting change occurred.
Never request passwords/API keys/setup codes in chat. Do not call invited-user
delivery or supplier verification complete without actual acceptance evidence.
