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
| BodyParts3D 4.0 | Official DBCLS open-data archive | Licence verified 2 December 2026 as CC BY 4.0; corrected IS-A compound crosswalk maps all constituents for 239/242 skeletal entries and 136/177 muscle groups | Mesh-quality/registration audit, model decision, per-structure references, independent review |
| Z-Anatomy | Open repository derived from BodyParts3D | Inspected; share-alike and mixed licences | Audited MSK subset and attribution/derivative analysis; not blanket-cleared |
| Visible Body / Complete Anatomy | Consumer products / benchmarks | No commercial embedding licence established | Do not treat a consumer subscription as an embedding licence |

Public product pages are not a licence. A reply, demo or downloadable asset is not a contract. Do not import proprietary models, screenshots or text from a benchmark product.

## Open-data route: BodyParts3D 4.0

Checked 2 December 2026. The official DBCLS BodyParts3D licence page (last updated 27 February 2025) licenses the database under **CC BY 4.0 International**. Required credit: “BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International”. This differs materially from the CC BY-SA 2.1 Japan terms attached to the pinned 3.0/OrganUI models: CC BY 4.0 permits commercial use and adaptation with attribution and has no share-alike condition. It is not a vendor contract, a coverage guarantee or an anatomical review.

Official downloads checked:

- [Download page](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html) and [licence page](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html).
- `partof_BP3D_4.0_obj_99.zip` (62 MB): 1,258 OBJ meshes and 839 unique FMA concept IDs in the OBJ headers.
- `isa_BP3D_4.0_obj_99.zip` (136 MB): 2,234 OBJ meshes. The historical audit reported 1,659 unique headers; the checksum-pinned continuation independently counted 1,658 unique FMA concept IDs. Use the newer machine-readable audit for the downloaded copy.
- Published IS-A/PART-OF part lists.

Mesh-level audit of both downloaded archives:

- PART-OF: 6 meshes have “muscle” in the English name and 49 have “bone”.
- IS-A: 11 meshes have “muscle” in the English name and 53 have “bone”.
- Current skeletal source IDs: 237/242 in PART-OF and 239/242 in IS-A. The three unmatched in IS-A are `FMA13509` (intervertebral disc T12–L1) plus `BP28`/`BP24`, which are 3.0 representation IDs for right/left costal cartilage rather than FMA concept IDs; a name-based mapping is still needed for those two. PART-OF also lacks `FMA45097`/`FMA45098` (right/left foot sesamoid bones), which IS-A includes.
- Historical group-header count: 2/167 in PART-OF and 7/167 in IS-A. These group IDs are not the constituent mesh IDs; these counts do not establish muscle coverage. The corrected IS-A crosswalk below supersedes the earlier inference.
- The published IS-A part list has 93 entries with “muscle” in the name, but this includes parent, zone and organ concepts. The mesh audit confirms that this is not a count of individual skeletal muscles.

Corrected conclusion: official 4.0 is a viable candidate source for both bones and a substantial muscle subset. The compound-to-element map resolves all constituents of 136/177 current muscle groups (336/428 individual constituent IDs) to actual archive files; five further groups are partial and 36 have no current ID mapping. It also resolves 239/242 skeletal entries. This is catalogue mapping, not anatomical accuracy or fixed V1-A completion. See [reproducible crosswalk and geometry audit](bodyparts3d-isa-crosswalk-2026-12-02.json) and [continuation assessment](continuation-2026-12-02.md). Current assets remain unchanged. Do not relabel the existing 3.0 adaptations as CC BY 4.0.

## Decision rules

- Do not purchase or accept terms until a written quote, coverage inventory, technical demo and licence review are available.
- Do not use a consumer subscription as a substitute for commercial embedding rights.
- Do not infer individual-muscle completeness from mesh count, grouped labels or a larger file.
- Prefer the official CC BY 4.0 archive for new BodyParts3D-derived assets where the mesh audit supports it; do not relabel existing CC BY-SA 2.1 Japan assets.
- Do not treat a permissive data licence as anatomical review, comprehensive coverage or clinical validation.
- Do not claim independent anatomical review, comprehensive coverage or clinical validation from vendor marketing.
- Do not remove the current model's partial/limitations labels while a replacement is unlicensed or unverified.
- Keep the current model and references available only within their existing licence and attribution terms.
- Treat a vendor's security/privacy answers as evidence to verify, not as a compliance certification.

## Next actions

1. Follow up the five supplier enquiries and record replies/bounces without inventing responses.
2. Evaluate a 4.0 bone/muscle subset with one shared transform, mesh optimisation and independent review; keep current assets while evaluating a 4.0 bone/muscle subset and resolving missing coverage.
3. Shortlist candidates that can provide a named structure/side/head inventory and per-structure reference metadata.
4. Request a time-limited technical demo covering our persistent panel, selection events, iPhone performance and offline/caching behaviour.
5. Obtain written commercial, attribution, termination/portability, privacy and security terms.
6. Have the owner review cost and contract risk before any purchase or agreement.
7. If no compliant option is available, keep V1-A open and retain the current partial model with explicit limitations; do not substitute unlicensed content.

## Limits

This is a public-information and procurement record, not legal, tax or clinical advice. No supplier has been selected or paid. No reply, quote, contract, demo or licence is claimed unless separately recorded. The BodyParts3D 4.0 audit is a licence and header-level coverage check of both archives, not a complete anatomical inventory, mesh-quality review or independent approval. The current anatomy remains partial and independently unreviewed.
