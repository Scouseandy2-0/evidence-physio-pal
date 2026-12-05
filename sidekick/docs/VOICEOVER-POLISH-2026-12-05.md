# CPD VoiceOver polish | 5 December 2026

The owner reported the iPhone workflow worked but felt clunky, without
isolating a specific failed gesture. Improve two observed friction points,
not general accessibility certification:

- Applying or clearing filters and using review-date shortcuts restores
  keyboard focus to the equivalent control without moving the viewport
  to the summary. One persistent polite status announces the count or
  invalid-date message. The error also remains visibly highlighted.
- Review-date dialogs remember the actual button used even when a Safari
  tap does not focus it. The title can receive initial native focus
  without subsequently being focused a second time. Close still does
  not steal newer focus from another dialog or action.

Scope: no data, authentication, billing, sending, schema or account changes.
The cumulative asset appendix keeps the already released PDF and layout
fixes and still lets the exact incumbent authentication handler answer
first. Source and app asset transformations are checksum-pinned in the
selected deployment procedure. The previous usability version d8865c6d
is the compatible rollback point. No physical VoiceOver acceptance is
claimed before the owner repeats just these two changed interactions.

## Release evidence

- 63 UI and export regression tests passed; 11 Chromium workflows, 60 emulated layout/axe cases and 28 isolated packaged-overlay checks passed. These exercised a fictional workspace, not a real screen reader.
- Cloudflare saved and served version **8ea98d07** at 100% on the protected preview. The exact saved source read back as SHA-256 `877c8c05f3d1ff44b0d47d4ca8085a49365b04c6897074b2b80532b7335587b0` before activation. All 19 signed-out hosted smoke checks passed. The previous compatible rollback is **d8865c6d**.
- One optional physical confirmation remains: on iPhone Safari with VoiceOver, apply a CPD filter to hear the count, then open and cancel Set review date and check focus returns to the initiating button. No record change is needed.

- Owner feedback from iPhone after the polish: “Looks better.” This is positive overall feedback, not separate confirmation of the count announcement or exact focus return, nor general accessibility sign-off.
