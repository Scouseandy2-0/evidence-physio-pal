# Learning editing reliability — 29 November 2026

Candidate release: `2026-11-29-learning-editing`.

Five authorised changes:

1. Saving a research search now restores the original list when the save queue refuses the change. Retrying does not encounter a phantom duplicate.
2. Attaching and detaching teaching paper references now restore both reference snapshots and the plan timestamp when queueing is refused. Successful detachment focuses the saved-paper selector.
3. Changing a teaching reference's reading basis uses a copied source snapshot, validates the requested value and restores the visible selection when the change cannot be queued. It does not modify appraisals or CPD snapshots.
4. Blank/out-of-range/non-integer teaching durations remain unsaved drafts in memory for the current visit, survive navigating away and returning, show an inline status and invalid state, block teaching exports and participate in unload/recovery guards. Restore saved duration explicitly discards that duration draft. Valid saved durations retain automatic agenda recalculation only when the agenda still matches the previous generated suggestion. These drafts are not a promise of persistence after a reload or browser termination.
5. Individual appraisals can be removed through explicit confirmation, with a Keep appraisal action. A refused queue retains the appraisal and confirmation. Saved papers, CPD reflections, teaching plans and revision sets remain. CPD entries whose original appraisal was removed say so instead of presenting a broken linked-appraisal button.

Verification: actual app DOM/event tests cover refused search creation/retry, reference attach/detach/retry, reading-status rollback/retry, invalid duration navigation/export/unload/restore and confirmed appraisal removal with linked learning retained. All 224 automated tests, syntax checks, production build and whitespace checks passed. Publication is confirmed separately by Sites. No physical iPhone, Safari, VoiceOver or Stripe sandbox test is implied.

Stripe payments remain off. No secrets, catalog objects or payment settings changed.
