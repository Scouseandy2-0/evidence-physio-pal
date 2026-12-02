# BESS source update and deployment acknowledgement — 2 December 2026

Current update: [Owner clinical/security sign-offs](owner-signoffs-2026-12-02.md) are approved by Andrew Lockhart on 2 December 2026 for the non-anatomy protected preview. BESS deployment accepted; live release label verified and 19/19 public checks pass. Earlier pending-owner-approval/deployment statements below are historical. No independent external review or penetration test is claimed.

Andrew approved the newer BESS pathway and reported running the pinned ba0545e deployment command without issues. The connected signed-in Chrome app subsequently displayed `App release: 2026-12-02-workflow-checks`. A fresh public unauthenticated check passed 19/19. This supports deployment acceptance; the exact Worker version ID/traffic and remote source SHA were not inspected. Preserve that distinction.

The shoulder pack now uses BESS Patient Care Pathway: Subacromial Pain (2025), DOI 10.1177/17585732251374282, as its primary source. The BESS-hosted PDF was retrieved and the mapped opening sections read; no claim of reviewing all treatment recommendations is made. The 2021 summary remains a historical comparison. This is a bounded educational source refresh, not a new patient-management protocol. Existing fictional case, three self-checks and pending clinical-review status remain. A source-date self-check replaces the dated-summary question. Source figure/PDF content is linked, not bundled.

Primary source: https://bess.ac.uk/download/1419/patient-care-pathways/30245/subacromial-shoulder-pain-2025.pdf . Publisher index: https://bess.ac.uk/bess-boa-patient-care-pathways/ . The publisher labels this 2025; its index upload date is March 2026. These dates serve different purposes.

Owner authorisation to use the source is recorded separately from independent clinical acceptance. Reviewer/decision/date fields remain blank. Updated blank review workbooks must be used for this revised version. Previously copied personal teaching plans are intentionally not overwritten. This later source refresh is not yet confirmed deployed; it does not invalidate the successful ba0545e deployment acknowledgement.

Candidate release label: `2026-12-02-bess-source`. Six focused content/source/export/workbook tests pass; syntax, production/preview builds and both packaged checks pass. The preceding full engineering/security batch passed 342/342; that full suite is not claimed freshly rerun for this content-only refresh.
