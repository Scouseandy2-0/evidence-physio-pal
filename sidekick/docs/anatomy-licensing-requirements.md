# Anatomy licensing requirements and vendor evaluation — 2 December 2026

Status: **decision open; no vendor selected, no agreement accepted and no purchase made.** The current pinned BodyParts3D/OrganUI model remains a partial preview. It is not a comprehensive atlas and does not satisfy V1-A.

This document turns the V1-A requirements and the supplier questions in [anatomy-commercial-options.md](anatomy-commercial-options.md) into a written evaluation checklist. It is a procurement aid, not legal advice or a vendor endorsement. A written quote, contract and technical demonstration are required before any commitment.

## Why a replacement or supplement is needed

V1-A requires a comprehensive whole-body musculoskeletal atlas with licensed bones and muscles, named/side/head coverage audited against an anatomical inventory, source-linked origins, insertions, actions and nerve supply for every selectable muscle, useful bone landmarks/articulations/attachment information, joint and nerve relationships, independent anatomical review and iPhone performance.

Current supplied state:

- 242 imported skeletal selectable entries and 177 muscle groups from separate source models.
- 50 skeletal entries and 46 muscle groups have draft references; the rest are catalogue-only or explicitly incomplete.
- Muscle groups may combine sides or heads; the models are not an anatomically registered overlay.
- Zero entries have a recorded independent anatomical approval.
- The named inventory is 419 selectable entries, not a count of individual-side muscles or bones.

The gap is coverage, per-structure reference content and independent review. A larger mesh file alone does not close it.

## Mandatory evaluation criteria

| Area | Requirement | Evidence to obtain | Current status |
|---|---|---|---|
| Coverage | Comprehensive whole-body MSK atlas with named individual muscles, sides and heads distinguishable; bones with landmarks, articulations and attachment information | Auditable structure/side/head inventory and coverage matrix against our required list | Not demonstrated by any candidate |
| Reference content | Source-linked origins, insertions, actions and nerve supply for every selectable muscle; useful bone reference content | Metadata export or API fields; named sources and version/date; sample records for review | Not demonstrated |
| Selection API | Stable IDs, selection/highlight/isolation, orientation and reset, region navigation, accessible text alternative | Technical demo and API documentation; test on our persistent panel | Not demonstrated |
| Mobile performance | Usable iPhone Safari performance with the required model complexity and region loading | Real-device demo or measured prototype; memory/load/frame evidence | Not demonstrated |
| Delivery rights | Licensed for an authenticated paid web app and its subscribers, not a consumer-only subscription | Written licence/contract covering embedding, redistribution, subscriber access and derived views | Not obtained |
| Attribution | Clear required credit and display rules compatible with the app | Written attribution clause and sample rendering | Not obtained |
| Updates/versioning | Source updates, errata, deprecation and change notification | Support/versioning terms and release history | Not obtained |
| Portability/exit | Export or continued access to licensed content, wind-down period, deletion/return terms | Contract termination and data-portability clause | Not obtained |
| Privacy/security | No patient data required; telemetry/subprocessors/location/retention disclosed; security questionnaire completed | DPA/subprocessor list, security documentation, breach notice terms | Not obtained |
| Clinical provenance | Named anatomical sources, review process and known limitations | Source/review documentation and errata process | Not obtained |
| Cost | Transparent setup, annual minimum, subscriber/page-view overage, support and tax | Written quote with all fees and assumptions | Not obtained |

## Commercial and legal questions for every candidate

1. Does the licence cover a paid consumer/student app with authenticated subscribers, including embedding in a web UI and mobile browser?
2. Is pricing based on named users, monthly active users, page views, model launches, API calls or something else? What counts as a launch or view?
3. Are cached assets, offline use, screenshots, exports and derived views permitted? If not, how must they be disabled?
4. Can we display our own labels, notes, quizzes and source links alongside the licensed model? Who owns those additions?
5. Can we use the content in marketing, app-store screenshots and review builds? What approval is needed?
6. What happens on termination or non-renewal: wind-down access, export, deletion, residual copies and subscriber notice?
7. Which entity contracts, which law governs, and what liability/indemnity/insurance terms apply?
8. Are there restrictions on clinical, diagnostic, educational or professional use that affect our wording?
9. What anatomical sources and review process support the content? How are errors reported and corrected?
10. What telemetry or third-party requests does the viewer make? Can they be disabled or disclosed?

## Candidate status

| Candidate | Route | Status | Next evidence |
|---|---|---|---|
| BioDigital | Hosted atlas/SDK | Enquiry sent 27 November 2026; no reply at last check | Written coverage, demo, commercial terms, security/privacy |
| VOKA | Embeddable interactive atlas | Enquiry sent 30 November 2026 | Coverage inventory, API, mobile demo, licence/quote |
| Primal Pictures | Anatomy.tv commercial/OEM | Enquiry sent 30 November 2026 | OEM embedding rights, coverage, quote, technical demo |
| Plasticboy | Downloadable assets / sister-company referral | Enquiry sent 30 November 2026 | Asset rights, browser delivery, coverage, update terms |
| Zygote | OEM viewer or licensed MSK assets | Enquiry sent 30 November 2026 | Individual-muscle coverage, viewer API, commercial terms |
| Z-Anatomy | Open repository derived from BodyParts3D | Inspected; share-alike and mixed licences | Audited MSK subset and attribution/derivative analysis; not blanket-cleared |
| Visible Body / Complete Anatomy | Consumer products / benchmarks | No commercial embedding licence established | Do not treat a consumer subscription as an embedding licence |

Public product pages are not a licence. A reply, demo or downloadable asset is not a contract. Do not import proprietary models, screenshots or text from a benchmark product.

## Decision rules

- Do not purchase or accept terms until a written quote, coverage inventory, technical demo and licence review are available.
- Do not use a consumer subscription as a substitute for commercial embedding rights.
- Do not infer individual-muscle completeness from mesh count, grouped labels or a larger file.
- Do not claim independent anatomical review, comprehensive coverage or clinical validation from vendor marketing.
- Do not remove the current model's partial/limitations labels while a replacement is unlicensed or unverified.
- Keep the current model and references available only within their existing licence and attribution terms.
- Treat a vendor's security/privacy answers as evidence to verify, not as a compliance certification.

## Next actions

1. Follow up the five supplier enquiries and record replies/bounces without inventing responses.
2. Shortlist candidates that can provide a named structure/side/head inventory and per-structure reference metadata.
3. Request a time-limited technical demo covering our persistent panel, selection events, iPhone performance and offline/caching behaviour.
4. Obtain written commercial, attribution, termination/portability, privacy and security terms.
5. Have the owner review cost and contract risk before any purchase or agreement.
6. If no compliant option is available, keep V1-A open and retain the current partial model with explicit limitations; do not substitute unlicensed content.

## Limits

This is a public-information and procurement record, not legal, tax or clinical advice. No supplier has been selected or paid. No reply, quote, contract, demo or licence is claimed unless separately recorded. The current anatomy remains partial and independently unreviewed.
