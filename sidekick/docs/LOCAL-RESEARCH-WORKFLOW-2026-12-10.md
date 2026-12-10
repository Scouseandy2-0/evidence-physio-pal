# Source to CPD · local implementation and evidence

The paper page now makes the shared workflow explicit: source access, saved
state, appraisal reading basis, and linked reflection/review/export. Indexed
full text is the first access action when the index supplies it; publisher,
DOI and fixed institutional shortcuts stay available. No entitlement, quality,
full-text reading or accredited CPD is inferred. Saved progress derives from
existing records; no new record type, quota, provider, preference sync or
institutional integration is activated.

Saving updates the progress text without replacing the paper heading or save
control. Existing appraisal/reflection handlers retain draft protection and
linked-record reuse. Reading basis comes from the actual latest appraisal,
not publication metadata. No automatic external/provider request is added.

## Exact verification scope

- Prior pathway checkpoint: full **899/899 automated tests** passed.
- Affected batch: **62/62** paper, DOM, learning admission/preference and sync
  checks passed. After the integration change, the final full suite passed
  **900/900**, 0 failed, in 35.5 seconds; app/preview builds and syntax checks
  passed. [Final verification and file hashes](../qa/evidence/local-final-verification-2026-12-10.json).
- The extended real-Chromium walkthrough reran all pathway cases on the new
  app, then completed a mobile query → article → save → abstract-only
  appraisal → one linked reflection → future review date → filtered exports.
- Provider pages returning 200/403/404 were **intercepted synthetic responses**;
  no actual article, publisher or entitlement was tested. Normal external
  navigation remains user initiated. No institutional login or credentials.
- A repeated reflection action reused the existing record; creation of the
  excluded second activity required explicitly leaving the existing editor.
  Account switching and pathway changes retained the same records.
- Downloaded actual PDF and DOCX. Poppler parsed the PDF; ZIP/XML parsing read
  Word text. Both contained only the selected reflection, its date, source,
  Abstract only basis, 2099 review date and 12 recorded minutes. The other
  activity was absent. PDF page one was also rendered and visually reviewed.
  This does not establish native Word/Safari/VoiceOver/device acceptance.
- Final receipt: [checks and file hashes](../qa/evidence/research-cpd-browser-2026-12-10.json).
  All seven browser groups passed, no page errors or real external requests.

The test harness initially omitted the workspace API's mandatory `updatedAt`
acknowledgement; the app correctly refused to confirm those synthetic saves.
The fixture was corrected to supply valid timestamps and enforce account/revision
matching. The first excluded-record attempt edited the existing linked record;
the final test explicitly cancels that editor before creating a new activity.
Neither failure justified changing the application's save or duplicate guards.
Only the final full walkthrough is credited for the new workflow/export gate.

## Permissions and anatomy preparation

[Master programme and 8 December research](MASTER-WORK-PROGRAMME-2026-12-08.md)
are preserved verbatim. Existing fixed NHS/MyAthens links collect no credentials
or sessions. Institution-specific Redirector integration remains held for written
OpenAthens/library commercial coverage; browser-controlled session reuse is not
application SSO or confirmed entitlement. No new outreach or GetFTR monitoring.

Anatomy remains research-only: exact BodyParts3D 4.3 mirror licence/provenance
requires resolution, AnatomyTOOL exact files/terms remain unverified, Alvar V1–V8
remain stopped. No model, viewer, source asset or processing pipeline changed.
See the existing anatomy handover and Appendix A; no repeated source search or
unlicensed asset import was needed in this batch.

## Continuation

Use the [single 32-section checklist](CONSOLIDATED-LAUNCH-GATES-2026-12-06.md).
Release-tooling GitHub commit `15a72437833e5a78d1fb639c8c6f5b389e00c3df`
and pathway commit `a97467172d4d9f8d6898b93d962203da5c998f9a` are separate.
The workflow delta is another feature checkpoint, never a sealed release input.
No further local speculative change is justified for the unattributed hosted
404: the next discriminating release check requires the separately approved
single disposable same-D1 rollback test. Current feature physical acceptance,
real Stripe sandbox clocks, provider/sync activation, institutional permissions,
independent reviews and anatomy retain separate gates. No deployment or paid
launch is cleared, and £0 additional expenditure was incurred.
