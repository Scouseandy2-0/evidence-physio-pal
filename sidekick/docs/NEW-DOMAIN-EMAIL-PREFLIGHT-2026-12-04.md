# New Sidekick domain email preflight — 4 December 2026

## Activation completed after owner approval

The owner approved the exact staged mail setup, support forwarding and verification
plus one non-secret test. Cloudflare routing is Enabled; support@physiosidekick.com
is Active and forwards to the now-verified support Gmail. Catch-all is disabled.
The DNS table contains the expected ten DNS-only records. Resend reports all four
records for mail.physiosidekick.com verified, with tracking off.

The single fixed test was sent at 22:05:38 UTC and reached the final Gmail Inbox
at 22:05:42 UTC. Provider metadata confirms delivered; Gmail/forwarder headers
confirm the expected sender/recipient/reply address, original SPF/DKIM/DMARC,
forwarded SPF, Gmail DMARC/ARC and TLS 1.3 on the final hop. These are scoped
delivery observations, not proof of end-to-end TLS enforcement. See
new-domain-email-live-2026-12-04.json for the sanitised acceptance receipt.

The existing application sender, app URL, passkey RP ID, owner credentials,
sessions, database and Sherlock domain remain unchanged. The actual runtime-bound
Resend credential has not been exercised with the new sender, so its cutover is
still separate work. No new approval or repeated domain/forwarding test is due
for this unchanged foundation. The original preflight below is historical;
the JSON plan now records the completed activation state.

## Original preflight

The owner personally registered physiosidekick.com. Cloudflare readback confirms
Active, expiry 4 December 2027, auto-renew OFF, renewal shown as $11.17/year,
Free zone plan and initially zero DNS records. The assistant did not buy the
domain or change auto-renew. A suggested eight-week review date is 9 October
2027; no reminder was scheduled without a request.

Resend's existing authenticated connector now has a prepared, unverified
mail.physiosidekick.com sending resource. Tracking is off, receiving disabled,
and enforced TLS was requested. The read tool does not expose TLS, so the
request is not independent readback proof of that setting. Sending region is
Ireland; this is not a claim of EU storage. No DNS verification or email send
has occurred. The resource is within the account's observed domain allowance.

The exact provider records and Cloudflare routing-wizard preview are in
../ops/dns/physiosidekick-email-plan-2026-12-04.json. Public DKIM keys are DNS
data, not private API keys or recovery codes. The separate BIND candidate
contains only the Resend sending records and the proposed DMARC policy.
Cloudflare's five root routing records should be applied by its current managed
wizard after approval; do not duplicate them with the sending import. The wizard
is at its unsubmitted Activate step, with no destination addresses yet verified.

Proposed address roles:

| Purpose | Address | Service |
| --- | --- | --- |
| Automated app mail | notifications@mail.physiosidekick.com | Resend sending subdomain |
| Support and replies | support@physiosidekick.com | Cloudflare routing to the existing support Gmail |

Publishing SPF/DKIM grants the mail provider authority to send for the new
subdomain. Root routing also determines where incoming support messages go.
Get one combined approval at that boundary: publish this scoped configuration,
send the Cloudflare destination-verification email to the established support
mailbox, and send one fixed non-secret test to the support alias. Confirm final
arrival in Gmail and aligned authentication, rather than provider acceptance
alone. No customer contacts, authentication codes or clinical content are used.

Re-check the live DNS baseline before applying anything. Do not replace other
records blindly. All mail records are DNS-only. Cloudflare's generated routing
MX priorities and key may change if the wizard is restarted; review the latest
wizard rather than treating the saved preview as immutable authority.

The default source/KDF deployment block stays in place. The current app address,
passkey RP ID, owner credentials, sessions, database, current recovery sender,
Sherlock DNS/mail and billing settings are unchanged. Do not point web traffic
at the new domain or treat this as an authentication migration. Keep the app's
current sender until the actual runtime credential path and compatible rollback
are accepted separately.

The new domain resolves the need to choose a brand, not the independent-channel
or strict no-provider-code-storage gates. Resend's documented storage-disable
feature remains paid and was not enabled. No assisted setup codes may be issued
on the strength of a newly created support alias or newly verified destination.

The Cloudflare dashboard also advertises a newer Free Email Sending capability.
Its sending-specific storage, logging and quota behavior have not been assessed;
do not infer them from the separate Email Routing privacy statement or enable it
as an automatic workaround for the retained-code constraint.
