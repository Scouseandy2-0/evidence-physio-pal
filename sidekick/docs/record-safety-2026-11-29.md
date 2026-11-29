# Record safety — 29 November 2026

Release: `2026-11-29-record-safety`.

Five authorised improvements:

1. Appraisal creation queues the appraisal and any required library paper together. A refused queue restores both lists and stays on the paper; retry creates one record. Existing appraisals remain accessible.
2. Blank, framework, learning-pack and duplicated teaching sessions open only after their creation is queued. Failed attempts leave the current view and existing plans intact.
3. Blank, student-prompt and regional-guide revision sets open only after queue acceptance. Refused recall ratings retain the current revealed card and do not advance the practice round or count a review.
4. Paper, reflection, teaching-session, revision-card, study-set and saved-search removals restore their lists when queueing is refused. Confirmation dialogs stay open for retry. Queued changes still require the normal server acknowledgement; queue acceptance is not an account-save guarantee.
5. An existing appraisal-linked CPD reflection can be reopened when Free creation limits are reached. Only creating a new linked reflection checks the quota.

Verification: targeted app DOM/event regressions exercise queue refusal, retry without duplicates, navigation after rejected removal, revision progression and reopening a linked reflection at the Free limit. All 219 automated tests passed, along with syntax checks, production build and git diff whitespace checks. Publication is confirmed separately by Sites. No new physical iPhone/VoiceOver or real Stripe sandbox checkout is claimed.

Stripe checkpoint: both STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET were confirmed present and marked secret in protected hosting configuration, revision 6. Existing version 42 was successfully redeployed with that revision (appgdep_6b0cacfb4c788191a2cb1e912b5511ce). Secret values were not read. Their validity and permission completeness remain unverified. PLUS_BILLING_ENABLED and PLUS_MERCHANT_READY remain false. The live webhook remains paused. The Stripe connection exposes only the live PhysioSidekick account; sandbox end-to-end tests remain blocked on sandbox access. Cloud-browser email verification was blocked by browser policy; do not repeat that route or use real money as a substitute.
