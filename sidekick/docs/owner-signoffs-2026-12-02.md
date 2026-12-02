# Owner clinical and security sign-offs — 2 December 2026

Andrew Lockhart explicitly approved the clinical and security sign-offs after confirming the BESS deployment completed. These approvals are now recorded as **approved by owner**, closing the requested owner sign-off items. Andrew is recorded as physiotherapist/project owner for clinical approval and project owner for security approval; no independent cybersecurity qualification or external penetration test is asserted.

| Approval | Scope | Decision |
|---|---|---|
| Clinical | Six non-anatomy FCP packs and four non-anatomy student units; versions listed in owner-signoffs-2026-12-02.json; includes shoulder draft 2026-12-02.1 using BESS 2025 | Approved by Andrew Lockhart, 2 December 2026 |
| Security | Current protected invite-only preview and the documented source-review findings/fixes | Approved by Andrew Lockhart, 2 December 2026 |
| Deployment | Owner reports the pinned 2d5a81a command completed; connected Chrome displays 2026-12-02-bess-source; 19/19 public checks pass | Deployment acceptance complete; provider Worker ID/traffic not inspected |

The source-reviewed release is commit 2d5a81a01efa0e7a1866a9ea1a2af284a698456b. This record-only update does not require another deployment or Terminal command.

Owner approval is not described as independent external review. The independent-review workbook is preserved without inventing reviewer activities, item-by-item findings or penetration-test evidence. Existing app labels describing independent clinical review as pending are not silently converted into certification. See the machine-readable approval record for the exact current content versions.

Anatomy remains excluded. The existing security findings (password hashing/runtime decision, authenticated request quotas and logout behaviour), provider/configuration/restore evidence, supplier arrangements and Stripe sandbox remain tracked for the applicable broader release. Owner approval does not erase those findings or authorise public access, payment collection or a patient-care purpose. Preview protection and both false billing flags remain unchanged.
