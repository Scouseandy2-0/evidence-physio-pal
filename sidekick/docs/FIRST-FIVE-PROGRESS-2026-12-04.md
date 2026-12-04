# First five tasks — 4 December 2026

Main live version remains 99f0528e until separately recorded publication of this
candidate. Existing owner passkey/recovery setup is completed and retained.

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
   upload remains unavailable without separate binding-preserving provider access.
3. Invited-user recovery remains blocked before issuance. Existing durable issuer,
   identity/approval/revocation code and prior fictional acceptance are retained;
   no new codes are minted. Discovery found no connected Cloudflare/Resend plugin
   or independent SMS sender. The Gmail profile confirms the advertised mailbox,
   but no previously verified independent second recipient/channel mapping or
   confidential second sender is established. New contact details are not proof.
   Do not enable public registration, owner reset or same-mailbox double delivery.
4. The actual Free Cloudflare account offers Workers Invocations, Workers Logs and
   Issues datasets. An unsaved threshold draft was scoped to this Worker and
   non-success platform outcomes, >=1, one-minute window, hourly repeat. See
   monitoring/physiosidekick-alert-plan.json. The draft was NOT created/enabled;
   no destination was verified by delivery and no notification was sent. Approve
   the exact operator destination/test before enabling or calling this complete.
   The existing logs are enabled at 100%, traces/issues disabled, no export
   destination or cron. Generic warn messages are not themselves Issues errors.
5. Supplier evidence advanced, not certified complete. Current official Resend
   documentation says its DPA is pre-executed at signup and an account copy is
   downloadable; US stored data, 30-day email/log retention and deletion limits
   are published. This does not verify this account's plan, domain or document.
   No connected supplier tool exists. The account Documents link requires auth;
   no contract, provider account, paid plan or service was created or accepted.
   A limited Gmail supplier-agreement/domain-verification search returned no
   matches. That is not proof that agreements do not exist. Profile/email ownership
   does not establish a business subscription, MFA, retention or processor terms.

## Concrete outstanding external requirements

- A private established recipient/verified-email mapping AND independent previously
  verified second channel/sender for a fictional delivery test. No raw codes in chat.
- Approval for one non-secret monitoring test to the advertised support mailbox
  and the bounded ongoing rule, after final provider query/destination validation.
- Read-only access/account evidence for the actual Resend plan/domain/Documents,
  and support-mailbox security/contract/retention configuration. Do not ask for API
  keys or passwords in chat. Do not automatically buy Workspace/SMS/Cloudflare.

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
figures must not be treated as current plan evidence. Current maximum retention
in the Workers Logs docs is seven days; actual plan/settings still need matching.
A region label is not a jurisdiction guarantee. An @gmail.com address alone is not
sufficient to infer whether any Workspace Personal/business agreement applies.

No completed Stripe sandbox, clinical/device/export or restore QA was repeated.
No live Stripe, anatomy work, real-user contact, purchase or owner credential reset.
