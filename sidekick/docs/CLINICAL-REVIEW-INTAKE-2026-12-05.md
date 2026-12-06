# Exact-draft clinical review intake (non-anatomy)

The 2 December blank review workbook is useful for notes but predates the
5 December knee wording revision. Use the current source inventory before
assembling a reviewer packet. This tool conducts no clinical review, contacts
nobody and neither approves content nor changes a release flag.

## 1. Generate the current scope

From `sidekick/`, at the candidate source revision:

```sh
node scripts/check-clinical-review-intake.mjs --inventory
```

The current inventory contains six FCP packs and four student units. The
paused anatomy unit is excluded. The output has an across-inventory digest and
per-item fingerprints of exact wording, questions and mapped source metadata
(including supplied source locations and editions where present). The knee
item is now version `2026-12-05.1`. Same-version edits also change the
fingerprint. A change in any in-scope item marks the previous overall receipt
stale; a human may reconcile unchanged item fingerprints with their original
evidence. Do not blindly update old fingerprints to match. This does not
read live citations, certify their currency, or confirm which bytes are
served on a hosted preview.

### Prepare one narrow reviewer packet

No application account is needed to inspect a draft. Generate only the
requested draft and its source map. Start with safety-netting/referral if
a suitable reviewer is available. Save in a private folder and share only
after approval:

```sh
node scripts/check-clinical-review-intake.mjs --packet fcp safety-netting-referral > safety-netting-review.md
# A separate research-learning draft, if requested:
node scripts/check-clinical-review-intake.mjs --packet student appraisal-uncertainty > appraisal-review.md
```

The packet has a version, exact-draft/inventory fingerprints and blank
review fields. Keep a completed response private; don't commit names,
dates, patient information or responses. Review still requires a real
qualified reviewer and exact-scope approval; a generated packet is not
an independent review.

## 2. Check coverage privately

Keep real signed reviews, names, qualifications, dates and conflict
declarations in the authorised private review record, not GitHub. In the
metadata file, store only one entry per in-scope item. Root fields are
`schema` (copy from the inventory), `inventoryDigest` (copy `digest`) and
`rows` (array). Each row has precisely:

| Fields | Meaning |
|---|---|
| `kind`, `id`, `version`, `draftHash` | Copy from the exact reviewed inventory item, excluding its title. |
| `origin` | `independent-reviewer-claimed`, `owner`, `developer`, `formative-pilot`, or `fictional-fixture`. The first label is not proof of independence or identity. |
| `reviewedOn` | Real non-future UTC calendar date, `YYYY-MM-DD`. |
| `decision` | `reviewed-no-changes`, `changes-required`, or `out-of-scope`. |
| `checks` | `accuracy`, `sourceCurrency`, `safetyAndScope`, `localPathway`, and `learnerClarity`; values `checked`, `issue`, or `not-applicable`. No-changes requires core checks and no issues. Changes-required needs an issue. |
| `privateEvidenceRef` | Opaque internal reference beginning `REV-` followed by 6–24 uppercase letters or digits. Never a URL, name, credential, case record, or attachment. |

```sh
node scripts/check-clinical-review-intake.mjs --check /path/to/private-review-metadata.json
```

Exit 2 means unreadable/invalid or stale input; exit 1 means incomplete coverage.
Exit 0 for a complete metadata shape is **not release clearance**: output
continues to say `clinicalSignoff: manual-review-required` and
`releaseAuthorized: false`. The report contains draft IDs and aggregate counts
only; it does not echo evidence references, file paths, or reviewer responses.
Corrections and out-of-scope items remain outstanding. Partial pilots are useful
formative feedback, not a substitute for independent review. The operator
must check the original response, person's scope, possible conflicts, actual
source versions and linked corrections/retest against the intended candidate;
attach a separate hosted-byte verification receipt where applicable. Keep
security, commercial and accessibility decisions separate.

## Verified locally

Six fixture tests covered current non-anatomy scope, stale wording and source
fingerprints, duplicate/unexpected rows, evidence consistency, separation of
owner/developer/pilot/fixture from claimed independent review, and private
CLI output. Even a fabricated structurally complete claim cannot set release
authorization or clinical sign-off. No real reviewer evidence, outreach,
hosted access, anatomy work or deployment was used.
