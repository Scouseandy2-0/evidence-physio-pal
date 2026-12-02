# Hosted PhysioSidekick verification — 2 December 2026

Observed through Andrew's connected Chrome session. Device described by Andrew as his MacBook. This is actual hosted-app evidence, separate from local automated tests. No credentials, recovery codes, tokens, account exports, personal learning text or account identifiers are included in this record.

Target: https://physiosidekick-preview.theconfidentphysio.workers.dev/ . Observed release label: `2026-12-02-anatomy-practice`. The aligned footer navigation was present. Exact provider Worker version/traffic and deployed Git SHA were not inspected; the release label alone does not establish them.

| Scenario | Observed result | Limit |
|---|---|---|
| Signed-in app | Owner workspace and complimentary + entitlement render with Account saved | No password entry, account switch or session revocation tested |
| Account dialog | Security & recovery, emergency-code setup link, email-recovery link and expiry explanation render | No code generated, emailed, consumed or copied |
| Exact PMID | `PMID 31316228` returned one record and paper route `#paper/31316228` with matching identity and DOI | Original-abstract request was started but the final state was not observed before navigation; no live abstract-load pass claimed |
| Exact DOI | `10.1002/14651858.CD004376.pub3` resolved to `#paper/25569281`, Exercise for osteoarthritis of the knee | Discovery/identity verification, not appraisal of the paper |
| Topic/pagination | Knee osteoarthritis returned eight records; Load more papers produced 16 distinct paper routes | One successful live topic/paging sample, not all query/filter combinations |
| CPD portfolio | Existing record displayed; PDF and Word both reached File ready with appropriately suffixed download links | Download event/history was unavailable to the connection. The owner subsequently confirmed separately that both requested files arrived in Downloads and opened correctly; download/open acceptance is closed on owner observation. Both formats are also byte/OOXML-checked in isolated QA |
| FCP library | All six packs opened; each had six content sections, source links and clinical-review-pending status | Render/access verification, not independent content approval |
| Student library | Four non-anatomy units opened, each with five questions/source links and review-pending status | Anatomy-specific unit intentionally left outside this pass; no completion/credit recorded |
| Recovery navigation | Setup GET showed a current-password form; Return to account settings reopened the account dialog | Setup form was never submitted; existing recovery credentials preserved |
| Persistence | Reload returned to the same account with the existing record present and Account saved | Existing records were not edited; this does not replace a fictional hosted write/restore or separate-account isolation exercise |

No real workspace records, invites, accounts, passwords, billing or privacy requests were created/changed/deleted in the hosted session. A disposable local SQLite exercise separately covers writes, failed-save recovery, backup/clear/restore and fictional privacy-request handling.

Outstanding actual-device evidence: Safari sign-in/session behaviour, iPhone/iPad/VoiceOver, exports opening and filtered export acceptance, two physical devices, account isolation on a disposable hosted setup and independent security review. No full WCAG, clinical, legal, public-launch or payment-provider approval is implied.

Owner follow-up: ICO amended for the app; physical-device checks reported good. See review-follow-up-2026-12-02.md for evidence limits. The historical outstanding-device paragraph above is superseded for general device acceptance and PDF/Word opening, not for every individually unobserved scenario.
