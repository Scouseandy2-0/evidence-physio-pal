# PhysioSidekick — fixed Version 1 completion checklist

Working baseline set under Andrew’s build authorisation: 27 November 2026, following Andrew’s instruction to define a finished product before asking others to judge the overall experience. Working name remains subject to clearance.

**This is the authoritative V1 scope.** It supersedes earlier open-ended roadmap priorities. BETA-READINESS.md remains a record of verification/launch gates, not a reason to recruit users before the defined product is built. Changes to this scope must be deliberate and recorded here; do not quietly move unfinished commitments to “later”.

## Product boundary

A connected research, anatomy, learning and professional-development companion for **UK MSK physiotherapists, first contact practitioners and physiotherapy students**. V1 is not a complete library for every physiotherapy specialty. The broader all-in-one career vision remains the long-term direction.

V1 must provide useful content in every promised area, not simply navigation, external links or empty editors. User-written notes remain separate from supplied learning material. A passed automated test is supporting evidence, not proof that an entire area is complete.

## Fixed acceptance checklist

| ID | Area | V1 is finished when | Current evidence and gap |
|---|---|---|---|
| V1-R | Research and original papers | Topic/title/author/PMID/DOI discovery, supported filters, paging and recovery work; source identity and original-paper access are clear; a recorded sample audit covers titles/authors/year/DOI/abstract states; saved searches and reference exports retain provenance | Implemented with automated checks and a recorded four-record live metadata/abstract-state audit plus 10 live scenarios (docs/research-audit-2026-11-27.md). A collective-author RIS defect was fixed; indexed-type omissions are disclosed. Hosted iPhone search/recovery remains unverified after earlier reported failures |
| V1-A | Regional anatomy | A comprehensive whole-body musculoskeletal atlas with licensed bones and muscles, named/side/head coverage audited against an anatomical inventory. Every selectable muscle has source-linked origins, insertions, actions and nerve supply; bones have useful landmarks, articulations and attachment information. Shoulder, elbow, wrist/hand, hip, knee, ankle/foot and spine remain minimum navigation areas. Joint/nerve relationships, selection/orientation/isolation/reset, independent anatomical review and iPhone performance are verified. Grouped mesh counts must not stand in for individual-muscle coverage | Pinned skeleton (242 structures) and muscle (177 groups) assets/catalogues are integrated. Seven regional guides connect bones, selected muscles, joint/movement notes and 11 key-nerve note cards. Source links, region/side filtering and exports are built. Muscles combine both sides; nerve/joint notes are not extra meshes. A docked tap-to-inspect panel adds 46 muscle/25 bone-family draft references, with explicit catalogue-only gaps for other selections. Independent review, real-device performance and final coverage verification remain open |
| V1-S | Student learning | At least 20 source-linked starter questions across five learning units (finding papers; understanding study design; interpreting results; appraisal/uncertainty; anatomy-to-evidence), with explanations and source locations; learners can add their own cards and practise/revisit them; supplied content is reviewed and distinct from self-authored answers | Personal revision workflow now includes within-set search/rating filters, filtered practice and PDF/Word exports. Five draft units now supply 25 source-linked questions, explanations, original practice tasks, exports and a bridge to personal revision drafts. All five require independent content review; mobile/assistive-technology checks remain open |
| V1-C | Critical appraisal | A complete source-linked appraisal can record the question, design, actual reading basis, findings, uncertainty, limitations and applicability; it saves/reopens/exports and leads to an editable reflection without inventing conclusions or evidence grades | Workflow and source-preserving PDF/Word appraisal exports implemented. Full recorded end-to-end device check and content review remain |
| V1-P | CPD and portfolio | Readers enter actual learning time, reflection/action, source, outcome and follow-up; records edit/reload correctly; selected dated/type-filtered portfolios print/export with linked evidence; no implied accreditation or automatic competency award | Workflow includes direct PDF and editable Word portfolio exports, with HTML/Markdown alternatives and linked-evidence snapshots. Developer/desktop checks and Andrew’s actual iPhone reflection creation, repeated PDF downloads, Word download and Pages opening/layout are evidenced in docs/device-evidence.md. Date-based due/future/undated views and matching portfolio exports are implemented. Cross-device/reload, filtered multi-record iPhone exports and final wording review remain |
| V1-F | FCP teaching area | Six complete source-linked teaching packs, not six empty frameworks: knee OA; low back pain; shoulder pain; recognising possible inflammatory presentations; diagnostic uncertainty/non-MSK masqueraders; safety-netting/referral communication. Each has objectives, preparation, timed agenda, fictional discussion case, facilitator source checkpoints, learner questions and take-home activity. Each records its sources, version and review status. Packs can be copied into an editable saved teaching plan and exported. Reviewed content is required before delivery/premium claims | Teaching planner includes source-preserving PDF/Word plan exports with draft/planned-time boundaries. All six source-linked drafts are implemented, with independent copies/exports; clinical review, source currency confirmation and final corrections are incomplete |
| V1-D | Accounts, saved work and recovery | Same-account iPhone/Mac saving, separate-account isolation, pending changes, conflicts, failed saves, backups/import and corrupted-file rejection are verified. Users have a documented practical account-data deletion/recovery route and accurate data information | Invite-only individual accounts are implemented in the private preview with isolated workspaces, owner/reviewer roles, session revocation, account-scoped export and in-app closure. Developer checks also cover storage/recovery, confirmed clearing with revision protection, local cleanup and explicit discard-to-account recovery. Physical devices, provider-backup erasure and independent security review remain unfinished |
| V1-U | Usability, accessibility and support | First-use guide, readable responsive layouts, keyboard/focus, mobile navigation, zoom/reflow and VoiceOver checks pass the agreed scenarios; problem reporting gives a usable support route and honest delivery status; privacy/terms/support details are finalised for the intended audience | Guide/preferences/report preview work. Full device/accessibility checks and managed support/public documents remain incomplete |

## Fixed content floor

- Seven named MSK regional anatomy areas, including licensed major-muscle 3D coverage. Do not substitute unlicensed imagery or generated anatomy for missing source assets.
- Five student learning units with at least 20 reviewed starter questions in total. Quantity is a floor, not permission to pad the library.
- Six FCP packs with the common content structure above, each versioned and source-mapped. Draft packs are not counted as reviewed or ready for paid delivery.
- Existing general practice-resource links remain a curated source shelf. Standalone outcome-measure calculators are not a V1 commitment; adding one requires a separate scope decision, permitted use/version and scoring validation.

## Delivery order from this baseline

1. **Fill the content gap:** build the six FCP pack drafts and the five student units. First implementation: knee OA evidence/exercise teaching pack, copied into the existing saved-session workflow. Keep source maps and content-review status alongside the material.
2. **Finish anatomy coverage:** source/license suitable major-muscle assets; add regional navigation and source-linked joint/nerve learning; review representations. Do not declare a complete atlas or invent mesh labels.
3. **Close workflow gaps:** complete account-erasure/recovery arrangements, final exports/support/privacy and device/accessibility checks. Fix defects when found throughout the build; do not use test-count increases as a substitute for content progress.
4. **Feature-complete review:** verify every V1 row against evidence. Only then invite people to assess the whole product experience. Focused anatomy/clinical source review can happen earlier on completed material; it does not imply the whole app is ready for users.
5. **Release gates:** name clearance, intended audience/privacy/support sign-off, any paid tiers/billing/cancellation and iPhone distribution checks. No charges or external invitations are implied by this plan.

## iPhone and App Store boundary

The first implementation remains the existing responsive web app/Home Screen installation. The native Apple route is a separate distribution gate for the same defined feature set: wrapper/native build, Apple enrolment/signing, physical-device/TestFlight tests and submission material. Do not describe the web app as an App Store app, or describe Apple distribution as complete before those steps pass. Packaging should follow stable workflows rather than delaying content work behind an empty native shell.

## What does not count as done

- A placeholder page, generic template or external link standing in for a promised content section.
- A “reviewed” label without the recorded reviewer, version, scope and outstanding corrections.
- Successful localhost/automated tests standing in for physical iPhone/Mac or VoiceOver evidence.
- Generated publications, invented clinical facts, inferred evidence grades, auto-filled learning time or a competency certificate.
- A pending deployment standing in for a confirmed live release.

## Change control and progress

Use the V1 IDs in work notes and release summaries. Mark implementation, developer verification and independent review separately; do not use a single percentage that conceals a missing anatomy or FCP section. Reopen a completed criterion if later evidence shows a defect. Record any proposed addition as post-V1 until it has an explicit scope decision.

## Recorded anatomy scope clarification — 27 November 2026

Andrew clarified that the anatomy area must be substantially more complete than the current selected-muscle preview. V1-A now requires comprehensive whole-body musculoskeletal coverage and useful source-linked reference information for every selectable muscle/bone; the seven named MSK regions are a navigation minimum, not the atlas boundary. The existing 177 muscle groups combine 428 upstream source meshes and include paired sides/parts. Neither number establishes a complete individual-muscle inventory. Current supplied references cover 46 muscle groups and 50 skeletal structures, with missing records explicit and all notes pending review. These partial assets do not meet the revised criterion. No arbitrary count increase, duplicated left/right label or hidden incomplete entry can satisfy the requirement.

## Integrated owner-review build — 28 November 2026

Developer work now includes a primary-source pass across all five student units and six FCP drafts (version 2026-11-28.1; 25 student questions and 18 FCP discussion self-checks), a 419-entry source-selection/reference inventory with explicit gaps, mandatory actual-time entry, retained reflection warnings, native fonts and a single owner-review journey/notes export. The six packs and five units remain pending independent review; the inventory does not satisfy comprehensive V1-A coverage.

The owner requested a coherent version to review rather than checks after each small change. The private owner-review build therefore offers one walkthrough with disclosed gaps; it is not feature-complete V1, a paid/public launch or closure of the table above. Exact developer/browser evidence and remaining external/device gates are in docs/OWNER-REVIEW-READINESS.md.

## Independent completion pass — 29 November 2026

See docs/COMPLETION-STATUS.md for current developer work and evidence. Autosave rejection/recovery, individual record management, source-preserving exports, support/email drafting and packaged-Worker checks have been extended. Live research and independent RIS-parser checks passed. Twenty of 21 source URLs were reachable; PubMed help timed out. No independent clinical/anatomical approval, comprehensive-atlas delivery, physical-device gate, full supplier-erasure arrangement or Stripe sandbox pass is inferred. These remaining fixed-scope commitments have not been moved to a later product version.

## Developer audit and accessibility pass — 30 November 2026

Commits `191a849`, `77ca23b` and `52145fe` on `codex/physiosidekick-prototype`; not deployed. See docs/COMPLETION-STATUS.md for the full evidence record.

- 247/247 automated tests passed, with syntax, production-build and packaged-Worker checks. Security headers were hardened (framing, HSTS, COOP/CORP, cross-domain policy and permissions) and regression-tested.
- Automated accessibility checks now report zero axe violations across 42 route/viewport checks (320, 768 and 1280 px), including dialogs and learning sub-views, with no document-level horizontal overflow. Lighthouse accessibility scored 100 on Overview, Research, Learn, CPD, FCP and Plans. Contrast, target-size, accessible-name and heading-order defects were fixed. This is not a manual WCAG 2.2 AA certification, VoiceOver pass or physical-device result.
- Live research flow passed: exact PMID `31316228` and DOI lookup, keyword search, save after account confirmation, library persistence and paper detail. NCBI backup behaviour and missing-abstract messaging were verified honestly when Europe PMC timed out.
- Core workflow passed: a saved paper was appraised, seeded a CPD reflection without invented time, and saved with 25 explicitly entered minutes and its source; PDF and Word portfolio exports downloaded with valid signatures. The Knee OA FCP pack copied into an editable 30-minute session with its source-map/version guidance intact.
- Pasted `PMID 123`/`PMID: 123` identifiers are accepted, malformed identifier prefixes fail visibly, and a local-preview `localhost` origin mismatch was fixed with regression coverage.
- V1 acceptance gaps remain unchanged: physical iPhone/Safari/VoiceOver, independent clinical/content review, comprehensive licensed anatomy, Stripe sandbox, supplier/privacy evidence, independent deployment decision and owner release approval. No V1 row is marked complete by this pass. Evidence and limitations: [docs/audit-2026-11-30.md](docs/audit-2026-11-30.md).


## Non-anatomy completion focus — 2 December 2026

Andrew requested completion/verification of all non-anatomy work while replacement-atlas discussions continue. Keep V1-A open and pause further anatomy integration; this does not reduce its fixed commitment or mark the whole app complete. Current per-area implementation, local/hosted evidence and independent/device/supplier/sandbox blockers are recorded in [docs/NON-ANATOMY-STATUS.md](docs/NON-ANATOMY-STATUS.md). The responsive web app remains the core implementation; native distribution is separate.
