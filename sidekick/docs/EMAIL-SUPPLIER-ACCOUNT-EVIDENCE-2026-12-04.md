# Email supplier account evidence | 4 December 2026

Scope: PhysioSidekick's owner-controlled test preview and its email/support services. Not Project Sherlock and not an independent legal or launch sign-off. No account or security settings, purchases, routing or billing were changed.

## Resend

- Authenticated connector readback confirms the dedicated sending domain is verified in the EU sending region, sending enabled, receiving disabled, open and click tracking disabled. The reported limits are 100 emails/day and 3,000/month. On 5 December 2026 the owner confirmed Billing shows **Free**. Resend's published Free-plan retention is **30 days for email and log data**; flexible retention is listed for Enterprise. No account override or actual purge was independently tested, and there is no need to look for an Enterprise control. The app's real owner recovery email was independently verified through this domain after cutover (see recovery-sender-cutover-2026-12-04.md).
- Resend publishes US storage of email content and delivery logs and a standard 30-day retention for emails and logs on Free, Pro and Scale. EU routing does not establish EU storage. The official DPA reference is public; Resend says its DPA is pre-signed and effective at signup, and an executed copy is available under Settings > Documents. A copy of the Resend Data Processing Addendum dated 31 December 2025 was supplied by the owner on 4 December 2026 and identified from its title page. The PDF is retained privately, not in the repository. Account-specific execution and authenticity were not independently verified. Sources: https://resend.com/legal/dpa and https://resend.com/security/gdpr.
- Account-only settings evidence still needed: current personal MFA/team enforcement status. The security connector returned tool-not-found; the private Documents page redirected to sign-in. No mailbox evidence supplied an account copy in the scoped search. Do not enable paid content-retention controls.

## Support mailbox

- Existing Cloudflare routing evidence and the approved test show the dedicated support alias forwards to the owner-controlled Gmail inbox. The Gmail connector verified a Google security notice that two-step verification was turned on 14 November 2026; that establishes historical enablement, not current state, methods, devices, or account recovery settings.
- Andrew confirmed on 4 December 2026 that Google 2-Step Verification is on for the support destination. This is owner confirmation, not an independent dashboard readback. The connected mailbox is an @gmail.com address; no Workspace supplier contract was verified for it. No processor DPA was verified for this consumer Gmail inbox. Do not record it as a contracted Workspace processor or assume that the separate Project Sherlock mailbox supplies a Sidekick contract.
- Recommendation: keep this inbox for controlled testing/low-risk correspondence and keep patient data out. Before depending on it for customer support where processor terms are required, document the mailbox/privacy decision or use a dedicated mailbox under suitable business terms. No purchase is authorized by this record.

## Live Cloudflare readback and mailbox policy | 4 December 2026 UTC

Read-only dashboard checks targeted the existing PhysioSidekick Worker and its bound preview D1 only. No records were queried, exported or restored for this check.

| Control | Account evidence | Meaning and limit |
|---|---|---|
| D1 residency | Settings showed **Region: Western Europe**, **Jurisdiction: None**, and **Read replication: Disabled**. | This is an observed region, not a contractual EU-only or UK-only restriction. Cloudflare says a D1 jurisdiction is set at creation; it would not constrain Workers processing or telemetry. [D1 documentation](https://developers.cloudflare.com/d1/configuration/data-location/) |
| D1 backup window | The bound database's Time Travel page showed **7 days**. A prior restore rehearsal used a different disposable D1 with fictional data. | Do not promise immediate removal from backups. If restoring an older snapshot for a real incident, verify and reapply post-snapshot erasures before restoring service or user access. Independent exported-backup inventory and end-to-end erasure acceptance are separate. [Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/) |
| Worker logs | Production settings on the protected preview showed logs on, invocation logs on, dashboard persistence on, 100% sampling, traces off, and no export destinations offered in this Worker panel. No log entries were opened to inspect content. | Published Workers Free retention is **3 days** for retained dashboard logs; this is the product limit, not a dated purge test or a claim about all Cloudflare telemetry. Account-level Logpush and access/erasure controls are not attested by this panel. [Workers pricing and retention](https://developers.cloudflare.com/workers/platform/pricing/) |
| Cloudflare terms | Published [Customer DPA](https://www.cloudflare.com/cloudflare-customer-dpa/) reviewed as vendor evidence. | Do not infer regional restrictions, export status, or a completed international-transfer assessment from it. Confirm applicable account terms and purposes before relying on the setup for paid/public users. |

### Support mailbox decision for the protected preview

Use the existing forwarding alias only for low-risk, owner-managed preview logistics and generic support. No patient information, clinical documents, passwords, passkeys/recovery codes, payment details or identifiable attachments. If sensitive material arrives, don't forward it or paste it into issues, AI tools or GitHub; secure access, record a minimal incident reference separately, and follow the applicable retention and incident/rights process. Keep restricted email out of the repository. Before widening customer support, document the mailbox processing roles and accepted terms, named access, monitoring, retention and deletion. If a processor agreement is needed and unavailable for this inbox, use a suitable provider only after separate approval. [ICO processor contracts](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/accountability-and-governance/guide-to-accountability-and-governance/contracts/)

### Resend owner check remains

In the PhysioSidekick Resend account, confirm whether personal MFA is on (and whether team enforcement is shown, if applicable). The DPA and Free plan are already recorded. Report only the setting status; do not send secrets.
Google 2-Step Verification: **on**, owner-confirmed; no repeat check required.

No login, configuration, data, billing or provider changes were made. Do not rerun the already-verified recovery email test for this audit.
