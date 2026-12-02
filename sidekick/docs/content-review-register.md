# V1 supplied-content review register

Current update: [Owner clinical/security sign-offs](owner-signoffs-2026-12-02.md) are approved by Andrew Lockhart on 2 December 2026 for the non-anatomy protected preview. BESS deployment accepted; live release label verified and 19/19 public checks pass. Earlier pending-owner-approval/deployment statements below are historical. No independent external review or penetration test is claimed.

Latest 2 December owner acceptance and AI-assisted review: [review follow-up](review-follow-up-2026-12-02.md). ICO amendment, positive physical-device checks and completed PDF/Word download/open acknowledgements are recorded. Qualified independent clinical/security approval remains unrecorded.

This register separates draft preparation from independent review. It is not an approval certificate. All supplied clinical/anatomical material remains subject to the V1 completion criteria.

| Item | Version | Prepared material | Source verification so far | Review / delivery state |
|---|---|---|---|---|
| knee-oa-evidence | 2026-11-27.1 | 30-minute agenda, objectives, fictional case, learner questions, facilitator checkpoints, take-home task; readable pack, editable saved copy and Markdown export | Official NICE NG226 recommendations sections 1.2.1–1.2.3 and 1.3.1–1.3.4 plus corresponding rationale located and inspected through official-domain indexed content on 27 November 2026. Direct page fetch returned 403, so a current-page/version check is still required before delivery | Source-linked draft. Clinical reviewer, review date and approval NOT RECORDED. Does not count as one of six reviewed packs |
| low-back-pain-evidence | 2026-11-27.1 | 30-minute case/source discussion; three self-checks and facilitator points | NICE NG59 1.1.1 and 1.2.1–1.2.2 located in official-domain indexed content. Direct recommendation-page request returned 403 | Draft; current-page and clinical review pending |
| shoulder-pain-reasoning | 2026-11-27.1 | Shoulder assessment/source-currency case; three self-checks and facilitator points | BESS publisher page and original 2021 BESS/BOA publication (PMC7905504, PMID 33747136, DOI 10.1177/1758573220984471) opened. Its age and need to check the current pathway are explicit | Draft; current-pathway and clinical review pending |
| inflammatory-presentations | 2026-11-27.1 | Persistent joint-symptom case; three self-checks and source criteria discussion | Official NICE NG100 1.1.1/investigation preamble and NG65 recognition/referral content located through indexed results. Direct recommendation-page requests returned 403 | Draft; current-page and clinical review pending |
| diagnostic-uncertainty | 2026-11-27.1 | Changed-presentation/documentation case; three self-checks and facilitator points | NICE NG59 alternative-diagnosis material located; current HCPC conduct/ethics standards opened, including scope and record sections (effective September 2024) | Draft; clinical review pending |
| safety-netting-referral | 2026-11-27.1 | Follow-up ownership/handover case; three self-checks and facilitator points | HCPC standards opened. NICE NG12 safety-netting content located via a government-web-archive indexed copy and official evidence-document results; original current recommendations need confirmation. The 15 April 2026 guideline update was located in NICE history results. Consultation drafts were excluded as normative sources | Draft; current-page/local-pathway and clinical review pending |
| Student starter library | 2026-11-27.1 | Five units, 25 questions, explanations and source locations; task and personal revision bridge per unit | Official NLM PubMed guide, CASP design/appraisal/checklist pages, Cochrane Handbook chapters 3/14/15, systematic-review explainer and OpenStax A&P 2e 9.5 opened; internal pinned model provenance checked | Prepared draft; 0 independent reviews recorded |
| Regional anatomy | 2026-11-27.1 | Pinned skeleton and muscle models; seven regional guides, joint/movement notes, 11 key-nerve cards and tasks | Source checks and limitations in docs/anatomy-regional-review.md; mesh/ID/hash checks are not anatomical approval | Prepared drafts; expert and device review pending |

The generated content review pack records the current code versions (`2026-11-28.1` for all six FCP packs and five student units) and is the workbook to use for independent review. The table above retains the original preparation labels.

## Required review entry for each completed item

- Item ID/version and the source/version/date actually checked.
- Reviewer name, professional role and relevant scope (only record with their knowledge; none has been invented).
- Accuracy, wording, uncertainty, missing material, accessibility and source-location findings.
- Corrections made, unresolved limits and intended audience/use.
- Review date, next review trigger/date and explicit delivery state.

Material changed after approval needs proportionate re-review. A source being linked, a test passing or an editable copy being saved must never automatically produce a reviewed/approved label.

## Library status after five-pack draft build

Six source-linked drafts are prepared; zero have a recorded completed clinical review. The five new packs add 15 learner self-check questions with draft discussion points and source-section mappings. These are not a scored competency test and do not count as the separate V1 student starter-question library. Each pack includes its own fictional case, objectives, timed agenda, facilitator notes and take-home task. Personal copies preserve the source/version and draft status; copying or exporting never approves a pack.

Source boundaries: NG12 content is used within its suspected-cancer context to examine follow-up responsibility, not as a generic MSK referral algorithm. NG59 is scoped to low back pain/sciatica. The shoulder summary is identified as a 2021 publication rather than asserted to be the latest pathway. No new medication dose, emergency exclusion score, referral deadline or validated diagnostic checklist is supplied.

Student unit version 2026-11-27.2 updates the anatomy-scope question and model-coverage source after adding the separate muscle model. All five student units retain pending review.

## Inspector reference notes

| Item | Version | Content | Source evidence | Review state |
|---|---|---|---|---|
| Tap-to-inspect reference notes | 2026-11-27.1 | 41 muscle and 25 bone-family profiles (50 paired skeletal structures); other selections explicitly catalogue-only | Original factual summaries and section links mapped in docs/anatomy-inspector-review.md; no mesh attachment coordinates inferred | Prepared drafts; independent anatomical review pending |

Inspector reference version 2026-11-27.2 adds five scapular/back profiles (46 muscle groups now populated; 50 skeletal structures unchanged). Source links and unresolved coverage are recorded in anatomy-inspector-review.md. The V1-A acceptance requirement now explicitly demands comprehensive MSK coverage and per-structure reference content; current partial counts do not satisfy it.

A blank review workbook for all 419 imported selection entries is generated at [review-packs/anatomy-review-2026-11-29.md](review-packs/anatomy-review-2026-11-29.md), with a CSV carrying blank reviewer, decision, date, geometry/laterality, reference-content, regional-inclusion, source-currency, corrections and notes columns. It is prepared for independent review and does not change any pending state. The workbook is regenerated with `npm run review:anatomy`; a source-inventory or model change requires a new pack and proportionate re-review. Vendor/licensing requirements are in [anatomy-licensing-requirements.md](anatomy-licensing-requirements.md).

## Link availability recheck — 28 November 2026

The repeatable public-GET audit in scripts/audit-content-links.mjs checked 20 distinct student/FCP source URLs. Eighteen returned HTTP 200, including the previously inaccessible NICE recommendation pages. The NLM PubMed guide timed out; the internal anatomy-coverage page is private and was deliberately not fetched as a public resource. Exact statuses, redirect destinations, page titles and affected units/packs are recorded in content-link-audit-2026-11-28.json.

This supersedes the earlier direct-access failure observations for link availability only. It does not approve the source-to-claim mappings, establish that a guideline is the latest applicable version, close the PubMed-guide recheck, or replace professional review. All pending review states above remain pending.

## Developer source pass — 28 November 2026

All five student units and all six FCP packs now carry version 2026-11-28.1. The student pass records a source location for each of 25 questions, clarifies PubMed ranking, and adds an original CASP trial-reporting reference. The FCP pass checks the cited current-page sections, clarifies the NG59 group-programme context and adds the knee pack’s three structured self-checks (18 across six packs). Primary-source findings, source currency/access differences and exact corrections are in student-source-check-2026-11-28.md and fcp-source-check-2026-11-28.md. These developer source checks are not independent clinical approval: all pending review states remain pending and reviewed pack count remains zero.

The refreshed availability audit now covers 21 unique URLs: 19 reachable public sources, one PubMed guide timeout in the executor and one private internal resource. The separate primary-page review opened the PubMed guide successfully; the timeout remains an environment-specific observation. The external CASP checklist PDF is linked, not reproduced or embedded; its content licence is recorded in the student source-check notes.
