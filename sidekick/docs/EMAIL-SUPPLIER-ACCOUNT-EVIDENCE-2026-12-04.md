# Email supplier account evidence | 4 December 2026

Scope: PhysioSidekick's owner-controlled test preview and its email/support services. Not Project Sherlock and not an independent legal or launch sign-off. No account or security settings, purchases, routing or billing were changed.

## Resend

- Authenticated connector readback confirms the dedicated sending domain is verified in the EU sending region, sending enabled, receiving disabled, open and click tracking disabled. The reported limits are 100 emails/day and 3,000/month; this connector readback does not identify the plan or prove a retention override. The app's real owner recovery email was independently verified through this domain after cutover (see recovery-sender-cutover-2026-12-04.md).
- Resend publishes US storage of email content and delivery logs and a standard 30-day retention for emails and logs on Free, Pro and Scale. EU routing does not establish EU storage. The official DPA reference is public; Resend says its DPA is pre-signed and effective at signup, and an executed copy is available under Settings > Documents. This is vendor policy evidence, not a copy retained from this account. Sources: https://resend.com/legal/dpa and https://resend.com/security/gdpr.
- Account-only evidence still needed: executed DPA PDF from the correct Resend team, the plan and any retention/content-storage override, and current personal MFA/team enforcement status. The security connector returned tool-not-found; the private Documents page redirected to sign-in. No mailbox evidence supplied an account copy in the scoped search. Do not enable paid content-retention controls.

## Support mailbox

- Existing Cloudflare routing evidence and the approved test show the dedicated support alias forwards to the owner-controlled Gmail inbox. The Gmail connector verified a Google security notice that two-step verification was turned on 14 November 2026; that establishes historical enablement, not current state, methods, devices, or account recovery settings.
- Current two-step verification needs a signed-in Google Security readback. The connected mailbox is an @gmail.com address; no Workspace supplier contract was verified for it. Google states consumer Gmail has no processor DPA: https://support.google.com/policies/answer/9581826. Do not record it as a contracted Workspace processor or assume that the separate Project Sherlock mailbox supplies a Sidekick contract.
- Recommendation: keep this inbox for controlled testing/low-risk correspondence and keep patient data out. Before depending on it for customer support where processor terms are required, document the mailbox/privacy decision or use a dedicated mailbox under suitable business terms. No purchase is authorized by this record.

## Remaining evidence, one batch

Using already signed-in tabs if available: download the account DPA under Resend Settings > Documents; capture only the plan/retention and MFA statuses and the Gmail 2-Step Verification On/Off status. Keep the PDF private; sanitize any screenshots to exclude recovery addresses, codes, API keys, and other private details. Invited-user recovery remains blocked; owner recovery email delivery is complete and should not be repeated for this audit.
