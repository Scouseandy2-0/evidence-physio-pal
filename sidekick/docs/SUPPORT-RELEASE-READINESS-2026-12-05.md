# Support and owner-review safeguards

Development changes only. No report was sent, no user or support contact was
made, and no account, hosting, billing, anatomy or legal terms were changed.

1. **Reach the relevant support section.** The support page now has
   seven descriptive, same-page help links, each with a unique and
   programmatically focusable heading target. It works without JavaScript
   and retains the existing business/privacy navigation. Local structure
   checks do not replace Safari or VoiceOver navigation verification.
2. **Preserve work before troubleshooting.** The saving section distinguishes
   pending or interrupted saves, conflicts, a blocked recovery-storage
   read and a changed account. Keep the tab and relevant device copy,
   retry the appropriate operation, and avoid clearing site storage or
   emailing a backup. Examples are operational guidance, not proof that
   support staff can restore an unsaved record.
3. **Respect the report form's navigation choice.** The report builder
   includes the recent navigation context only when the form explicitly
   passes a true selection. A stale context object alone does not add
   events. Any included route/action summary is still allowlisted and
   strips identifiers. The existing on-screen checkbox default is
   unchanged in this patch; a report is never sent by the builder.
4. **Report unknowns accurately.** Missing or unexpected storage mode no
   longer asserts account saving. Missing or unrecognised pending status
   is shown as not confirmed, not as a clean device. Only the supplied
   type of trial, browse or account context is shown; user-entered text
   still needs manual review before sharing.
5. **Keep readiness evidence at its actual scope.** The evidence wording
   recognises the iPhone CPD creation, download, zoom and landscape
   observations, and the separately checked local filtered exports and
   recovery behavior. It does not treat positive CPD VoiceOver feedback
   as confirmation of individual announcements or focus return. Wider
   physical acceptance, supplier/retention decisions and independent
   learning review remain open. The original V1 scope baseline is unchanged.

Evidence used for the status refresh: [filtered export receipt](filtered-exports-round9-2026-12-05.json),
[CPD reading/VoiceOver polish](VOICEOVER-POLISH-2026-12-05.md), and the
[development evidence](NEXT-TWENTY-3-2026-12-05.md). Owner feedback is not
independent clinical, security or legal approval.

## Reproduce

```sh
node --test tests/support-release-readiness.test.js tests/support-page-ui.test.js tests/help.test.js tests/navigation-diagnostics.test.js tests/guide-and-review-readiness.test.js tests/support-ops-rehearsal.test.js tests/readiness-ui.test.js
```

25 local checks passed, including five new fixture cases. No hosted session,
real records, mail client or physical device was involved in these new checks.
