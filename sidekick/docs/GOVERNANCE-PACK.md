# PhysioSidekick | Governance and data protection pack
Document PSK-GOV-001 • v1.1 • 30 November 2026  
Accountable owner: Andrew Lockhart, trading personally as PhysioSidekick.  
Status: internal governance baseline adopted under delegated owner instruction; evidence gaps and launch holds remain. This is not legal certification, a signed owner risk acceptance, or authority to charge customers. Public-safe policy text only; retain personal evidence and credentials outside this public repository.

## 1. Scope, authority and document control
UK-focused adult educational workspace for physiotherapists and students. Research discovery, personal appraisals, CPD, teaching and revision tools, and incomplete anatomy preview. No patient consultations, clinical decision support, diagnosis, treatment, prescribing, assessment of competence or accredited qualifications. No identifiable patient information or confidential clinical records, including pseudonymised cases that remain identifiable. No runtime AI generation from learning notes in the reviewed release. No under-18 recruitment. No sharing with Project Sherlock. Separate processing registers, notices, systems, Stripe account, support records and evidence folders; shared controller/ICO registration does not authorise combining data. Review quarterly, annually in full and before a material feature, supplier, jurisdiction, data-category, pricing or audience change. Owner accountable for all decisions, with external specialist advice where necessary; no formal DPO appointment evidenced, review Art 37 criteria if scope changes.

ICO trading-name amendment submitted 30 November 2026; confirmation and controller registration reference/status to verify privately. No second fee assumed. Seller is Andrew personally; not VAT registered per owner. Owner confirmed the same business correspondence address as Project Sherlock: 7 Bowfell Close, Davenham, Northwich, Cheshire, CW9 8XE, United Kingdom, verified against Sherlock's published service terms (https://projectsherlock.co.uk/terms/). Authorised for PhysioSidekick trader/notice use; public source updated 30 November, deployment not verified. Trading eligibility and accounting arrangements remain private evidence tasks. Maintain separate business bookkeeping.

## 2. Controlled document register
| ID | Policy/assessment | Source/status |
|---|---|---|
| PSK-POL-01 | Privacy notice | ../web/privacy.html, v2026-11-29.1 published prototype; v2026-11-30.2 complaint wording and address committed, deployment pending; revise for paid launch and confirmed suppliers |
| PSK-POL-02 | Device storage/cookies | ../web/storage.html; published; verify platform cookies |
| PSK-POL-03 | Terms | ../web/terms.html; free prototype only; trader address committed, deployment pending |
| PSK-POL-04 | Refund/cancellation | ../web/cancellation.html; planned policy, paid off; address committed, deployment pending |
| PSK-POL-05 | Support/complaints | ../web/support.html and section 9; complaint wording committed 30 Nov, deployment pending |
| PSK-GOV-02 | ROPA & lawful basis | sections 3–4 |
| PSK-GOV-03 | DPIA screening and full precautionary assessment | section 5 |
| PSK-GOV-04 | Supplier/transfer assessment | section 6, PRIVACY-SUPPLIER-QUESTIONS.md |
| PSK-GOV-05 | Retention/deletion | section 7 |
| PSK-GOV-06 | Security and continuity | section 8 |
| PSK-GOV-07 | Rights, complaints, breaches | section 9, PRIVACY-OPERATIONS.md |
| PSK-GOV-08 | Educational/AI/content safety and accessibility | section 10 |
| PSK-GOV-09 | Commercial and billing controls | section 11 |
| PSK-GOV-10 | Evidence, tests, release and sign-off | section 12 |
Existing BUSINESS-AND-PRIVACY.md, PRIVACY-OPERATIONS.md and stripe-billing-2026-11-29.md supply detailed evidence. This pack adds decisions and gates, does not silently rewrite historical evidence. If conflict, more protective control prevails pending resolution.

## 3. Record of processing activities (Article 30)
Controller/contact: Andrew Lockhart, PhysioSidekick; theconfidentphysio@gmail.com (current prototype mailbox; business contract not confirmed). Data subjects: adult users, enquirers, complainants, persons incidentally named in prohibited content. No employee processing in scope. Locations: UK users; international hosting/support/research/payment processing possible, supplier facts in section 6. No routine Article 9/10 processing authorised. No sale or advertising use. Categories, recipients, deletion and security are specified below and in sections 6–8.

| Activity | Data / source | Purpose / Art 6 basis | Recipient / store |
|---|---|---|---|
| A1 identity and workspace | trusted platform ID; email/name at sign-in; saved papers, notes, appraisals, reflections, reviews, teaching/revision | requested service, 6(1)(b) | Sites sign-in; D1 workspaces keyed by owner ID; device recovery |
| A2 trial and entitlement | trial dates, customer/session IDs, paid-until, risk flag and check timestamps | requested trial/subscription 6(1)(b); necessary anti-abuse 6(1)(f) | memberships; Stripe only when enabled |
| A3 research | search terms, PMID/DOI, request metadata | fulfil requested retrieval 6(1)(b) where agreement exists; anonymous retrieval/security 6(1)(f) | server to Europe PMC/NCBI, direct browser fallback Europe PMC; original link destinations |
| A4 technical security | IP/temporary budget, operational logs, errors and allowlisted local navigation categories | security/reliability 6(1)(f) | Sites/hosting; temporary Worker and browser memory; voluntary support |
| A5 support | sender/contact, necessary report, correspondence | account service 6(1)(b); general support 6(1)(f) | Gmail/current mailbox; user-reviewed reports |
| A6 privacy rights/complaints | trusted owner ID/email, kind, reference, status/timestamps; minimum investigation evidence | legal obligation 6(1)(c) | privacy_requests; restricted private case log and mailbox |
| A7 payments, refunds, tax | hosted checkout details held by Stripe; minimum IDs, billing event ID, transaction/accounting records | 6(1)(b), legal accounting duties 6(1)(c), fraud/dispute 6(1)(f) | separate Stripe merchant, app memberships/billing_events, private books; paid disabled |
| A8 device storage | pending/recovery data, tab trial, preferences, import marker and drafts | requested service 6(1)(b) or 6(1)(f) recovery/security; separate PECR assessment | local/session storage/current-visit memory; device exports |
No marketing list, advertising pixels, session replay, automated significant decisions or runtime model generation from notes. Future optional marketing requires a new assessment and compliant choices. Article 9/10: no intended condition; if prohibited information is received, isolate, restrict, assess lawful handling/removal and incident duty; do not normalise or forward it. Never import Sherlock records.

## 4. Legitimate interests and storage assessments
Purpose / necessity / balance (proposed acceptance for narrow scope, review if implementation changes):
- LIA-01 security/fair trial: prevent abuse, unauthorised access, duplicate billing; minimal ID/timestamps, risk flags and transient budgets rather than profiling or device fingerprinting. Expected by users; false positives may deny access. Provide human review/support, preserve access to export where safe, explain objection and retention; no marketing reuse.
- LIA-02 anonymous research: return requested results and keep service available; query/identifier only, not identity/portfolio; direct fallback exposes ordinary network metadata. Users expect retrieval; personal details in free text are foreseeable. Explicit no-patient-query warning, do not persist search logs beyond verified necessity, supplier review; honour applicable objection.
- LIA-03 support and diagnostics: resolve faults and enquiries without collecting full portfolios; user reviews voluntary reports, automatic diagnostic categories stay local/current visit. Restrict access, delete routine correspondence at 12-month review, offer alternative minimal description; no hidden telemetry.
- LIA-04 payment disputes/security: use minimum transaction/entitlement references and necessary dispute evidence, not card numbers or unrelated learning notes. Human review, limited retention and access; activation conditional.
PECR storage: account recovery, requested tab trial, import barrier and explicit preferences appear necessary for requested features or user-requested functionality; document per-key necessity and verify platform auth cookies and exemptions against current law. No nonessential tracking authorised; if added, implement appropriate prior choice/withdrawal. Do not use agreement to privacy notice as blanket consent.

## 5. DPIA screening and precautionary DPIA
Screening: adult education, no intended sensitive data, no large-scale sensitive processing, location tracking, matching of unrelated datasets, children, employment scoring or automated significant decisions. However free text may contain identifiable patient or employer information; private portfolio loss or disclosure may have professional consequences; hosting, identity, recovery and payment introduce material risks. Complete a precautionary DPIA rather than claim exemption. Consultation: obtain owner review, independent content review, representative adult usability/privacy feedback without collecting confidential records; record objections. If scope expands or high risk remains after mitigation, stop affected processing and obtain appropriate specialist/ICO consultation under Art 36 where required.

Data flow: browser local/tab storage → Sites authentication → Worker checks trusted owner → D1 workspace/entitlement/rights records. Worker queries public research providers without owner ID or notes; direct fallback exposes browser IP. Exports generated on device. Support manually emailed. Future checkout redirects to Stripe; signed webhook updates entitlement only; no card data in workspace. Platform logs/backups separate. Minimise: no patient files, no clinical uploads, no advertising, no notes to external models, no duplicate data collections. Rights and necessity: users can browse without account, export and clear; erasure extends beyond active workspace via supplier assistance. Account/trial data limited to service needs. Risks below use severity S and likelihood L 1–3; scores 1–2 low, 3–4 medium, 6–9 high. Residual scores are targets only until evidence is recorded.

| Risk | Initial S×L | Mitigation / evidence needed | Target |
|---|---|---|---|
| Cross-account disclosure/IDOR | 3×3 | trusted identity, owner-scoped reads/writes, negative tests with two fictional users and admin role | 3 |
| Patient/confidential content entered | 3×3 | prominent prohibition at notes/import/query/support; incident isolation; assess minimising entry fields; no clinical use | 3 |
| Data lost/stale tab restores erased content | 3×3 | revision marker, conflict handling, recovery/export, multi-device restore/deletion tests | 3 |
| Unconfirmed hosting backups/logs/transfers | 3×2 | Sites DPA identified; get per-site facts, transfer assessment, erasure and restore evidence; no wider release until resolved | 3 |
| Account/support compromise | 3×2 | MFA, least privilege, secure mailbox, incident/restore exercises | 3 |
| Incorrect subscription or card/secret exposure | 3×2 | hosted Checkout, account pinning, signed webhook, no secrets in code, sandbox failure/refund tests | 3 |
| Misleading clinical/education claims or unreviewed content | 3×2 | educational boundaries, review labels, independent reviewer, source/license checks; block unsupported claims | 3 |
| Excessive diagnostics/rights retention | 2×2 | minimal data, deletion reviews, no raw portfolio reports, verified supplier controls | 2 |
| Inaccessible privacy/cancellation or record loss | 2×3 | real iPhone/VoiceOver and Mac testing; alternative email, export and accessible notices | 2 |
Current risk decision: no blanket acceptance; retain restricted prototype and paid-sales hold, no wider recruitment until material risks evidenced and owner records decision. Review on new AI, uploads, youth access, profiling, analytics, new geography or suppliers. If residual high risk cannot be reduced, do not proceed.

## 6. Supplier register and transfer review
Roles are processing-specific, not blanket labels. UK restricted transfer assessment: identify exporter/importer, countries and onward processing, applicable adequacy or safeguards (UK IDTA/Addendum or other valid route), local law/access risk and supplementary measures; record current UK data protection test/transfer assessment where needed. DPA alone does not prove configuration, deletion or transfer compliance.

| Supplier | Scope/role | Evidence and gaps | Decision |
|---|---|---|---|
| OpenAI ChatGPT Sites | hosting/identity/service operation; processor for hosted data under Sites DPA, platform account uses separately assessed | Sites terms and DPA identified 29 Nov; obtain applicability/account evidence, region, subprocessors, logs/backups, erasure/restore, support escalation; UK safeguards identified but effectiveness review outstanding | conditional prototype, wider/paid HOLD |
| Cloudflare via Sites | Workers/D1 infrastructure through hosting chain | verify actual subprocessor/service, region, retention and restore; do not substitute Sherlock direct contract | covered only to extent Sites chain confirmed; HOLD wider |
| Direct Cloudflare protected preview | Operator-managed Workers/D1; invite-only individual accounts, separate from Sites | Verified in wrangler.jsonc and preview entry; direct terms/DPA applicability, regions, log/backup expiry, subprocessors and transfer assessment still require account-specific evidence | private preview only; wider/paid HOLD |
| Resend | Owner-only password recovery; recipient email, delivery metadata and code-bearing email body | Implementation verified; testing sender only. Do not log code-bearing bodies. Verify applicable terms/DPA, message/log retention, subprocessors, transfer route and abuse controls before general mail | owner testing only; public delivery HOLD |
| Stripe PhysioSidekick+ | payment processing/subscriptions; controller or processor according to function and contract | live catalog, portal verified; obtain applicable terms/DPA, privacy, transfer, retention/exit and PCI responsibilities; sandbox and webhook pending | paid HOLD |
| GitHub | source/version control, repository and administrator metadata; not an approved user-data store | owner confirms use; public repository, no real user records or secrets; verify applicable GitHub terms, access/MFA, private security evidence, transfer arrangements for admin metadata and recovery | source-only use; separate from hosting of user records |
| Google consumer Gmail | owner-selected contact theconfidentphysio@gmail.com; voluntary support, rights communications | no verified business processor arrangement; obtain suitable business service/contract, security, retention and transfers or migrate | minimise prototype correspondence; wider/paid HOLD |
| Europe PMC / EMBL-EBI | public literature query service, likely independent recipient for its own processing | confirm terms/privacy, query handling and direct fallback; no identity or private notes sent | limited public queries only |
| NCBI/PubMed | public literature lookup, likely independent recipient | US processing possible; assess actual query data and roles, terms, minimise to public identifiers | limited public queries only |
| External publishers/source sites | independent destinations when user follows link | user choice; no portfolio data; check links/license | no automatic private transfer |
Annual and change-trigger review; record terms version, contract applicability, subprocessor list, breach route, security, access, export/deletion, region/transfer conclusion and owner decision in private evidence ledger. Do not claim UK-only hosting, exact backup expiry or universal provider training assurance. No supplier sign-off imported from Sherlock.

## 7. Retention, deletion and recovery schedule
| Category | Rule | Action/evidence |
|---|---|---|
| Active learning workspace | while user requests service; delete on removal/clear/valid erasure; no automatic inactivity purge | clear replaces content; retain minimal revision barrier; verify two devices |
| Revision/identity barrier | only as necessary to prevent stale restores, including closure | define end condition with supplier; do not erase blindly or keep forever |
| Trial and billing entitlement | necessary while account/trial/billing/dispute active; review on closure | document minimum anti-abuse period and justification before wider launch |
| Billing event IDs | minimum webhook deduplication/replay window; period not yet verified | determine Stripe replay horizon and implement safe purge before paid launch |
| Accounting/payment records | statutory/claim needs; for UK sole trader verify HMRC rule, generally at least 5 years after 31 January submission deadline for relevant tax year | separate ledger, restrict; confirm exact schedule/accountant; not full cards |
| Routine support | review/delete 12 months after resolution | monthly manual review, documented justified hold exceptions |
| Rights register / privacy complaints | open until resolved; review/delete minimum record 3 years after closure | explicit purge for closed rights rows; separate complaint log review |
| Research cache/budgets | 5-minute cache reuse; transient in memory, expired allocation may persist until overwrite/end | no claim of exact physical deletion; review platform logs separately |
| Local recovery/preferences/trial/drafts | per storage notice: until save/clear, tab/session end (restoration caveat), preference change, current visit | browser cleanup and exports separately; user instructions |
| Supplier logs/backups | unconfirmed | obtain actual periods and deletion/restore protections, do not promise immediate purge |
| Incident/legal hold | minimum evidence until investigation/claim/legal need ends | reason, restricted access, review date, disposal |
Monthly deletion review; log only counts/opaque refs, date, system, outcome and exceptions. Erasure: verify requester, export only if requested/necessary, clear active content, deal with membership/subscription separately, revoke access as appropriate, request supplier deletion, address mailbox/other copies, prevent restored data resurrection, explain justified retained data. No blanket guarantee of deleting independent platform accounts or local downloads.

## 8. Security and business continuity
Accountable owner maintains MFA on hosting, source, Stripe and support; unique credentials, device encryption, auto-lock/patching, least privilege, secret rotation and protected runtime settings, no keys or real data in source/chat/screenshots. Public source is not a secure evidence store. Enforce trusted server identity, owner-scoped queries, same-origin checks, revision control, signed webhook, account/mode pinning, anonymous rate limits (isolate-local, not global), safe input validation and dependency review. Review logs without exporting user content. Two-person review where practicable; no self-certification of independent content review.
Continuity: on provider outage disable affected write/checkout routes safely, preserve read/export access if secure, communicate status and avoid false save confirmations. User export/backups remain available where service works; local drafts are separate. Maintain encrypted private backup of source/configuration and nonsecret recovery instructions; confirm provider workspace export/restore, RPO/RTO and recovery contact before wider launch. Target restore within two working days for ordinary disruption where feasible, not a guarantee; urgent security containment immediate. Rehearse fictional account restore, deletion barrier after restore, billing reconciliation, compromised key rotation and service closure/export/refunds. No clinical continuity obligations imported from Sherlock. No real records in test fixtures.

## 9. Rights, complaints and breaches
Operate PRIVACY-OPERATIONS.md; check mailbox and owner request inbox every working day during operation, including deadline cover. Rights: log receipt immediately, proportionate identity verification, search relevant sources reasonably, deliver secure verified response normally within one calendar month; apply current lawful extensions/pauses only with recorded justification and timely notice. Do not conflate account clearing and full erasure or cancellation. Review third-party information and exemptions individually. Escalate missed deadlines/supplier nonresponse. No automatic email claim.
Data protection complaints (DUAA duty effective 19 June 2026): accessible email route and written alternative as appropriate; accept plain-language complaints and authorised representatives, log immediately, target acknowledgement within five UK working days, statutory maximum 30 days starting day after receipt. Begin proportionate investigation without waiting for acknowledgement, keep complainant informed, communicate outcome and reasons without undue delay, explain ICO route and corrective actions. If also a rights request, track separate legal clock; no forced form or mandatory sign-in. Use private log: reference, receipt, acknowledgement deadline/date, issue, investigation/actions, updates, outcome/date, ICO route, review/delete date. Public wording added to privacy generator, privacy and support source on 30 November (deployment not verified): “If you are unhappy with our use of your personal information, email our support address. You do not need to use legal terms or sign in. We acknowledge data protection complaints within 30 days, aim to do so within five working days, investigate and tell you the outcome without undue delay. You can complain to the ICO.” Keep public privacy/support notices aligned.
Breach: contain, revoke compromised credentials, preserve minimum evidence, timestamp awareness, assess confidentiality/integrity/availability, affected data/people and harm, engage supplier; document every breach including non-reportable decision. Notify ICO without undue delay and within 72 hours of awareness where risk threshold met, explain delay if late; notify affected people without undue delay if high risk, unless valid exception. Do not wait for full investigation. Record incident ID, awareness, categories/counts, harms, containment, notifications, remediation, closure and lessons. ICO reporting route: https://ico.org.uk/for-organisations/report-a-breach/

## 10. Educational, AI, accessibility and intellectual property
No diagnosis, patient-specific advice, prescribing, medical-device or accredited/competence claims. Review intended purpose whenever functionality or advertising changes; reassess MHRA/clinical safety if moving toward patient-specific decisions. Preserve source/version and independent-review-pending labels. Distinguish source abstract, user notes, supplied educational text and any AI-assisted development content. User-authored CPD entries are self-reported, not validated credits. Verify references, updates, citations and licences; no full-text redistribution without permission. Anatomy incomplete: do not advertise comprehensive validated coverage; obtain independent anatomical review before claiming completion. Independent review of student/FCP material remains open. Do not upload user notes to consumer AI or development tools. Any future runtime AI requires new DPIA, supplier contract/data-use review, accuracy evaluation, human review and safety/claim boundaries before activation. Accessibility: aim WCAG 2.2 AA; real iPhone/VoiceOver paper navigation unresolved; test keyboard, enlarged text, contrast, focus, screen reader, exports, support/privacy/cancel flows. Provide alternative support/rights routes. Record release, device, observed result, fix/retest.

## 11. Commercial and subscription controls
Planned £7.99 monthly / £79 annual, 14-day no-card trial with no auto-charge. Existing refund promise: full first charge on request within 14 days, full unintended renewal on request within 14 days; no deduction for initial use; statutory rights take precedence. Period-end cancellation normally preserves paid access; downgrade retains existing learning data/export; no duplicate subscriptions. Refund via original payment method; do not ask for card numbers. Where law requires refund earlier or additional remedies, comply. Publish legal name, authorised geographical address, contact, total price, renewal terms, features/limitations, cancellation/complaints route and durable contract confirmation before charge. Confirm UK consumer law and new DMCCA subscription regime timing/applicability at release: October 2026 guidance and draft regulations specify 1 January 2027; design for required pre-contract information, durable confirmation, renewal reminders, easy online exit and applicable renewal cooling-off/confirmation/refunds; verify enacted rules before launch. Do not assume existing refund text alone is sufficient. UK-focused sales only until overseas tax/consumer obligations assessed. Verify VAT turnover obligations and trading eligibility privately; no live activation by delegated policy adoption.
Stripe: separate account, catalog and portal verified; no need for standalone payment links for hosted Checkout; account-specific server key/webhook secret not evidenced installed, webhook recorded disabled. Use isolated sandbox; test success/failure, retry, duplicate prevention, cancellation, switching, refunds/disputes, receipts, renewal reminders and entitlement after downgrade. Keep PLUS_BILLING_ENABLED and PLUS_MERCHANT_READY false until evidence and explicit release decision. Link correct published notices in portal after final review. Never test using live money or another business account without explicit authority.

## 12. Release and accountability register
| Gate | Owner / evidence required | Status 30 Nov |
|---|---|---|
| G01 separate governance pack and public policy inventory | owner / this pack and existing sources | drafted/adopted baseline |
| G02 ICO/controller and trader disclosures | owner / registration confirmation, deployment of confirmed trader address, business eligibility | address confirmed; ICO submitted; other evidence open |
| G03 Sites supplier/transfer/deletion | owner / account-specific evidence and documented conclusion | open |
| G04 business mailbox | owner / appropriate contract, MFA, retention and transfer evidence | open |
| G05 DPIA/LIA/ROPA and retention approval | owner / completed evidence, consultation and residual risk decision | drafted; approval of residual risks open |
| G06 rights/complaints/breach | owner / publish aligned wording, fictional SAR/complaint/breach exercises and deadline log | procedures and public source wording committed; deployment and tests open |
| G07 security and recovery | owner / two-account access, MFA, backup/restore, stale-tab deletion, private evidence | partial |
| G08 content/AI/accessibility | owner + independent reviewer / source/licence, accuracy, anatomy, iPhone/VoiceOver and Mac evidence | open |
| G09 Stripe and consumer rules | owner / sandbox, renewal/cancel/refund/receipts, final terms and tax review | paid HOLD |
| G10 final release decision | accountable owner / date, exact release, closed gates, remaining risks, next review | HOLD |
Recorded source baseline: PR #3, head b4ea21368b05d9cebd1fe211642dab840d7a4d4e. Business/privacy record reports 240 automated tests, Sites v46 public notices 200, anonymous privacy endpoints 401, fictional local request workflow; not a new test run or proof of full deletion. Preserve current public free prototype restrictions, no wider recruitment or paid launch merely because this pack exists.

Private evidence log template: ID; gate; date; exact release/config; source/contract version; evidence location; finding; reviewer; pass/fail; residual risk; next review. Keep raw exports, identities, addresses, registration/security numbers, account screenshots and contracts in restricted owner storage. Owner decision template: scope/release; gate outcomes; unresolved risk; accept/defer/stop; rationale; name/date; next review. Do not fabricate signature. Any material change reopens affected gate.

## 13. Primary references
- Existing repository evidence: BUSINESS-AND-PRIVACY.md, PRIVACY-OPERATIONS.md, PRIVACY-SUPPLIER-QUESTIONS.md, DATA-AND-SUPPORT.md, stripe-billing-2026-11-29.md; schema at ../db/schema.ts; public notices at ../web/.
- ICO DPIA: https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/accountability-and-governance/data-protection-impact-assessments-dpias/when-do-we-need-to-do-a-dpia/
- ICO data protection complaints: https://ico.org.uk/about-the-ico/media-centre/news-and-blogs/2026/06/new-data-protection-complaints-law-now-in-force/
- ICO handling: https://ico.org.uk/for-organisations/how-to-deal-with-data-protection-complaints/what-do-we-do-when-we-receive-a-complaint/
- ICO registration: https://ico.org.uk/for-organisations/data-protection-fee/change/
- OpenAI Sites terms: https://openai.com/policies/chatgpt-sites-terms/
- Sites DPA: https://openai.com/policies/chatgpt-sites-data-processing-addendum/
- Subprocessors: https://openai.com/policies/sub-processor-list/
- UK distance selling: https://www.gov.uk/online-and-distance-selling-for-businesses
- UK subscription contracts guidance: https://www.gov.uk/government/publications/subscription-contracts
- Draft subscription regulations: https://www.legislation.gov.uk/ukdsi/2026/9780348287912/part/1/data.xht
- HMRC sole-trader records: https://www.gov.uk/self-employed-records/how-long-to-keep-your-records


## 2 December 2026 architecture correction

The direct protected preview and the legacy Sites deployment are distinct processing routes. Source privacy notice v2026-12-02.1 now describes both and the owner-only Resend flow; the revised privacy asset was uploaded in the Mac-confirmed 8d675a2 deployment; authorised browser rendering is still to be checked. No direct Cloudflare or Resend contract, retention, transfer or legal approval is inferred from implementation or from the separate Project Sherlock arrangements. Latest implementation/test evidence and open tasks: [autonomous continuation](autonomous-2026-12-02.md). G02–G10 remain open to the extent listed above.
