# PhysioSidekick business and privacy arrangements

Prepared 29 November 2026, release `2026-11-29-privacy-business`. This record replaces historical statements that no privacy notice, supplier DPA or request mechanism exists. It does not close the remaining facts below or activate paid sales.

## Concrete arrangements selected under the owner's authorisation

- Current prototype operator/controller: Andrew Lockhart, the established app owner. No limited-company status, company number, registered address or ICO number has been invented. Formal paid seller identity and a public business address still require the owner's facts.
- Contact: theconfidentphysio@gmail.com. Routine support/complaint acknowledgement target: five UK working days. No automatic mailbox monitoring or emergency service is claimed. No emails were sent by this work.
- Public notices: `/privacy.html`, `/storage.html`, `/terms.html`, `/cancellation.html`, linked from footer/support and sign-in guidance; downloadable HTML copies. Notice version 2026-11-29.1. Free prototype terms are current; paid-policy choices are explicitly for launch, not an active paid offer.
- Audience: adult physiotherapists/students; no patient-specific clinical service, accreditation or competence award. No patient-identifiable records, payment cards or unnecessary health information are required or requested.
- Planned refunds: full first-charge refund requested within 14 days; unintended renewal refunded on request within 14 days; no deductions for initial use under this commercial promise; statutory remedies preserved. No cooling-off waiver is required by this policy. Payment-flow implementation, accounting retention, merchant identity/address and testing remain prerequisites to paid launch.
- Routine support retention: review for deletion 12 months after resolution. Longer necessary legal/dispute copies require a recorded reason, restricted access and review date.
- Rights register: minimum account reference, trusted sign-in email, type/timestamps/status; retain while open and review/delete three years after closure. The operator inbox contains an explicit expired-record purge; this is not an automatic scheduled purge.
- Learning workspace: retain at the user's request until removal/clear/erasure request; no inactivity purge is claimed. Cleared content is replaced by an empty workspace with a revision marker to prevent stale-tab restoration. Trial/billing eligibility, rights register, device copies, supplier logs/backups and downloads are separate and disclosed.
- No added advertising pixels, session replay or third-party analytics SDK. Operational/platform traffic metrics are disclosed separately. Account recovery/preferences/tab demo storage is documented with actual lifetimes and cleanup controls.

## Supplier evidence

Read on 29 November 2026:

- https://openai.com/policies/chatgpt-sites-terms/ — dated 6 November 2026. Section 3 identifies Site owner responsibilities/controller role and links a Sites-specific DPA. E-commerce via a third-party payment provider is permitted under section 2.6; this is not a blanket financial-transactions prohibition.
- https://openai.com/policies/chatgpt-sites-data-processing-addendum/ — hosted-data processor framework, subprocessor obligations, UK transfer safeguards, and return/deletion instructions at termination are documented. An exact per-Site backup/log purge window is not established. No UK-only hosting or universal non-training promise has been invented.
- https://openai.com/policies/sub-processor-list/ — dated 14 October 2026, includes web hosting and a Plus/Pro Sites section. The app implementation uses Cloudflare Workers/D1, but that does not establish regional placement or every supplier's per-account retention.
- https://policies.google.com/privacy — current support mailbox uses Gmail. A dedicated business-mail processor agreement/retention configuration has NOT been verified. Do not label a consumer Gmail account as a verified Google Workspace arrangement. Resolve appropriate business email contracting before treating the supplier register as complete.
- Europe PMC/NCBI receive research requests, not forwarded platform identity or learning notes. Direct browser fallback exposes ordinary connecting-network information to Europe PMC. Third-party paper pages are separate destinations.
- Stripe is configured but sales remain off. No changes to its account, keys or webhooks were made by this pass.

## Operational data inventory / lawful-basis choices

| Processing | Necessary data | Basis selected | Retention/control |
| --- | --- | --- | --- |
| Requested account workspace | Platform account ID, sign-in email/name in requests; user learning content | Service arrangement performance | User removal/clear/erasure criteria; minimal revision barrier |
| Entitlement/trial fairness and security | Trial timestamps, minimum provider references/risk flags | Service performance and legitimate interests | While required for account/billing/security; account closure assessment removes unneeded data |
| Research retrieval | Search terms/PMID/DOI, necessary technical request information | Requested service; legitimate interests for security/availability | Short in-memory cache/counters; saved records follow workspace criteria |
| Support | Sender email, necessary correspondence and voluntary report | Account service or legitimate interests | Review at 12 months after resolution; exceptions documented |
| Rights requests | Trusted owner ID/email, kind, dates, status | Legal obligations | Open then three years after closure, with explicit purge |
| Device recovery/preferences | Necessary pending records and requested choices | Service delivery/requested preferences | Browser/tab/current-visit lifetime documented |

No blanket consent checkbox is used as a substitute for these bases. A privacy notice is informational; future optional marketing/tracking would require separate choices. No new marketing list was created.

## Still required from the owner / suppliers

1. Confirm whether the seller will be Andrew personally or a named company, and provide the actual postal/business address authorised for public trader notices. No private address was copied from another project.
2. Supply any existing ICO registration reference, or complete the official fee/exemption assessment under the correct controller. Do not automatically buy a second registration: the ICO permits adding trading names for the same controller. No registration or fee payment has been made here.
3. Confirm actual Site-specific log/backup deletion and region controls with the supplier, plus appropriate business-email contracting and retention controls. Supplier questions are prepared in PRIVACY-SUPPLIER-QUESTIONS.md; not sent.
4. Complete actual Stripe sandbox/cancellation/refund/receipt tests before activation. Keep existing merchant-ready and paid-sales flags false until all launch dependencies pass.

These are evidence/fact/contract dependencies; wording or a test count cannot settle them.

## Sources for regulatory checks

- https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/individual-rights/the-right-to-be-informed/what-privacy-information-should-we-provide/
- https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/individual-rights/individual-rights/right-to-erasure/
- https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guidance-on-the-use-of-storage-and-access-technologies/how-do-we-manage-consent-in-practice/
- https://ico.org.uk/for-organisations/report-a-breach/personal-data-breach/personal-data-breaches-a-guide/
- https://ico.org.uk/for-organisations/data-protection-fee/register/new-registration/
- https://ico.org.uk/for-organisations/data-protection-fee/change/
- https://www.gov.uk/online-and-distance-selling-for-businesses
- https://www.gov.uk/online-and-distance-selling-for-businesses/online-selling

The live notices are specific to the implemented prototype; no claim of regulator approval, complete legal certification or paid-launch readiness is made.

## Verification

240 automated tests, syntax/build and packaged-Worker asset/auth checks passed. In local Chromium using a fictional identity, the form recorded a reference and initial response target, the owner inbox displayed it and changed its status to In review, and the privacy notice rendered with a downloadable copy and no inspected desktop horizontal overflow. No real privacy request, support email, legal registration, fee payment or production data deletion was made. Publication is confirmed separately by Sites.


## Publication confirmation

Sites version 46 succeeded on 29 November 2026 at 23:43 UTC, source 2d027490761d4fc876e4d96db055bb2ede1bf4e9, deployment appgdep_6b0cb895d72081918ddc69fe466ee14b, runtime revision 6. Production database overview confirms privacy_requests alongside the existing three tables. Public notices returned 200 and anonymous privacy request/admin endpoints returned 401. No production request or personal-data row was created/read/deleted for testing. Paid sales remain off.


## Governance update — 30 November 2026

See [GOVERNANCE-PACK.md](GOVERNANCE-PACK.md) for the standalone PhysioSidekick ROPA, LIA, precautionary DPIA, supplier and transfer register, retention, security, continuity, rights and complaints, educational safety and paid-launch gates. Owner confirmed personal trading identity and non-VAT status; ICO amendment to retain Project Sherlock and add PhysioSidekick was submitted 30 November; confirmation pending. Full authorised public trader address and actual ICO status/reference remain private evidence tasks. This supersedes earlier unknown seller-identity wording, not the historical publication record. Do not publish a partial or unverified address. No supplier, residual-risk, live payment or final release gate has been closed by drafting the pack.

## Owner confirmation — 30 November 2026

Business correspondence address confirmed as the same published address as Project Sherlock: 7 Bowfell Close, Davenham, Northwich, Cheshire, CW9 8XE, United Kingdom (https://projectsherlock.co.uk/terms/). Privacy, terms and cancellation source updated; deployment not verified. Use theconfidentphysio@gmail.com for all PhysioSidekick support, privacy and complaints. Owner confirms Cloudflare and GitHub usage. Record actual architecture as Sites-managed Workers/D1 and GitHub source control, not Sherlock's direct Cloudflare configuration or agreement; do not put user records into public source. See Governance Pack v1.1 for separate supplier assessments. Gmail choice does not by itself establish a business DPA or retention evidence. ICO confirmation, supplier evidence, testing and release holds remain open.
