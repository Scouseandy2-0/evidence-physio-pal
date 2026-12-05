# Local usability and filtered-export evidence — 5 December 2026

Started from the verified branch head `310cfe26e3931d79843e33d816405e3413bcb439`.
The 5 December checkpoint and completed acceptance were retained. Changes are
development-only: the main preview and its pinned authentication artifact were
not deployed or changed. No real account, supplier, billing or external sending
was used. Invited-user recovery remains off and anatomy remains paused.

## Reproduced and fixed

- CPD filtering, Show all records and review shortcuts removed the focused
  control and left focus on BODY. They now focus an outlined selection summary,
  including an understandable invalid-date message or zero-result count.
- Queued native dialog-close events could steal newer focus or clear the next
  dialog's opener. Close handling now preserves a reopened dialog and any newer
  focus destination; fallback restoration happens only when focus was lost.
- At 200% root text the fixed sidebar overflowed below the viewport and its
  brand/profile content escaped its width. Navigation now wraps and scrolls
  within the sidebar, including keyboard access to About.
- At 320px/200% the CPD action squeezed the heading into a narrow column.
  Page-title actions now wrap underneath when they need space.
- Chromium's internal date segments could lack the input's visible outline.
  Focus within a date field now outlines its whole control.
- The PDF renderer stranded field labels at page ends. Headings and labels
  now stay with following content while long learning text can still span pages.

## Verification

- [Browser receipt](usability-local-2026-12-05.json): Chromium 158.0.8127.0,
  Playwright 1.62.1, axe-core 4.14.1. All 11 workflow checks passed, including
  60 populated CPD/library/dialog cases at 320, 390, 768, 1280 and landscape
  844px, each at 100/150/200% root text. No document overflow or automated axe
  violations. 110 Tab transitions checked visible, unobscured focus; dialog
  wrap/Escape/return focus and non-anatomy Learn arrow/Home keys passed.
- A new disposable local SQLite database held seven fictional reflections.
  Combined inclusive dates, activity, text and outcome filters selected exactly
  two (55 minutes), excluding five controls. Workspace/revision stayed unchanged
  throughout verification. Browser requests to external origins were blocked;
  none were attempted. Local CSP bypass was used only to inject axe.
- [Export receipt](filtered-exports-local-2026-12-05.json): the actual app's PDF
  and Word buttons generated [the four-page PDF](../qa/evidence/2026-12-05/filtered-portfolio.pdf)
  and [editable Word file](../qa/evidence/2026-12-05/filtered-portfolio.docx).
  Both contain the two titles, learning/review dates, 55-minute total, Unicode,
  linked appraisal notes and the two expected active reference targets. Excluded
  records, dates and unrelated evidence are absent. These are fictional reference
  identifiers; no external paper/content validation was attempted.
- Opened PDF with PyMuPDF; inspected DOCX XML/hyperlinks and rendered it using
  bundled LibreOffice. Visually reviewed every final page: PDF 4/4, rendered
  Word 3/3. No clipping, overlap, missing glyphs or stranded field labels remained.
  This is not native Microsoft Word acceptance or PDF accessibility certification.
- Affected DOM/UI/export regressions passed locally (63/63). Three new unit/DOM
  regressions cover multi-record selection, actual Word content/links and focus
  rebuilding/queued-close races. A pre-existing closure-test mock was corrected
  to distinguish the client's read-only initial status GET from a closure POST;
  passkey/recovery implementation was not changed.
- Added a development-branch CI workflow for these local fictional checks. It
  has read-only repository permissions and no deployment step/provider secrets.
  [CI run 47504347970](https://github.com/Scouseandy2-0/evidence-physio-pal/actions/runs/47504347970)
  passed for implementation commit `c98606c3a1d4d8be623c475df7549ad2d9b6c62e`: all
  affected tests, browser workflows and actual download inspection succeeded.
  [Sanitised CI receipt](usability-ci-2026-12-05.json).

## Reproduce without hosted access

Run `node --test tests/*ui.test.js tests/help.test.js tests/tab-navigation.test.js
tests/portfolio*.test.js tests/filtered-portfolio.test.js` from `sidekick`.
The CI workflow records isolated browser-dependency installation and invokes
`scripts/check-usability-local.mjs`; it builds only the document-export bundle,
not anatomy or a deployable authentication release. Inspect its actual downloaded
files with `scripts/check-filtered-export-files.py`. The binary receipt records
their SHA-256 hashes; fresh exports can have different timestamps/ZIP metadata.

## One remaining device checklist

No physical iPhone/Safari or VoiceOver session is available here. The browser
results are automation/viewport/root-text emulation, not device acceptance or a
complete WCAG review. Keep prior owner device and basic download acceptance closed.
Once this development build is available on an authorised disposable target:

1. **iPhone Safari:** with fictional CPD records, enlarge text and rotate; check
   the heading/action, filters and date controls remain usable and scrollable.
2. **VoiceOver:** apply/reset filters and hear the new selection/error summary;
   open/close Reading and review-date dialogs and confirm focus returns to the
   intended control without jumping to the top.

There is no new QA URL in this receipt because no deployment was performed.
Do not test these unpublished fixes against the unchanged normal preview or ask
the owner to repeat Zotero, billing, recovery or basic file-download checks.
