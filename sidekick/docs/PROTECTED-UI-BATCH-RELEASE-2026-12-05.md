# Protected UI batch release | 5 December 2026

Cloudflare reports **`4abd765a` Ready at 100%** on the protected
`physiosidekick-preview` Worker. Exact rollback is `154e8f2f`, which
includes the previously verified sync conflict fix. Both version readbacks
were checked by SHA-256. No database migration or rollback was performed on
the host.

## Included

- CPD review-date editing, staged date shortcuts, blocking stale exports,
  clearer keyboard focus and validation, plus PDF and Word contents links.
- Saved Papers sorting, unfiled filter, note/collection reveal, and return
  to the exact Workspace Search result.
- Research saved-search confirmation, load-more/retry focus, and client
  citation, result formatting and abstract-response improvements.
- Reading sizing and visible focus in horizontally scrollable tabs.

Only eight allowlisted JavaScript assets can change, and only after an
already-authorized same-origin GET returns the expected no-store bytes.
Each replacement also has a pinned output SHA-256. The incumbent source is
the unchanged prefix of the candidate. The backend publication query
contract, auth, billing, owner privacy inbox, `sync.js`, workspace schema
and pending-recovery formats are not part of this release. The development
branch's changes to backup imports and merge logic were also not promoted.

## Evidence and follow-up

- [Pinned assets and Worker hashes](../release/ui-batch-2026-12-05/manifest.json).
  Candidate `a821d243c3437b2a34c2e04de5a1f766c3f8c98d2e2d1e272cb9a37d02fcf425`.
  Rollback `c7ed7fcf31a31237935567da7276c96a3c7073d5321aa47211912047d339c7af`.
  The sibling transfer file holds just the verified appendix, not secret
  bindings, user data or a replacement backend.
- Local workerd: 52 checks against the exact candidate and previous source
  using shared fictional D1 and the same session across both version
  switches. The previous Worker read the save made on the candidate;
  the sync hotfix continued to serve in both versions.
- 20 focused UI integration tests passed with the selected files. Local
  Chromium ran 11 checks over 60 layouts with the exact candidate PDF/Word
  renderer and incumbent CSS. Opened and inspected both generated files:
  two selected reflections, five excluded, and functioning internal links.
- On Cloudflare: saved with no traffic first, independently re-read the
  stored source, then promoted the exact version. The 23 signed-out
  preflight checks repeated with identical results after promotion. Each
  of the eight allowed assets was separately denied to signed-out requests.
  Billing and merchant readiness stayed off; no credentials, account
  settings, registrations, records or provider settings changed.
- **Signed-in CPD interface verified in Chrome on Mac.** Andrew’s screenshot of
  the protected URL showed **Use this month** and **Use this calendar year** above
  the portfolio filters button. This is visual confirmation of live CPD UI,
  not signed-in verification of all eight assets, a hosted export test, or
  real Safari/VoiceOver acceptance. No records were changed during readback.
- If the release materially regresses the app, restore only `154e8f2f` and
  repeat the smoke checks. Never roll back the database for this release.

## iPhone Safari follow-up

After opening the protected My CPD page in iPhone Safari, Andrew reported that
both checks worked: the CPD date-filter flow and opening the exported PDF.
VoiceOver focus return was not separately confirmed for this version. This is
owner-reported device acceptance of those two actions, not an independent
accessibility audit or verification of every signed-in asset.

## Motorola Chrome walkthrough

Both CPD reflections saved on the protected preview. The first was still
present after one unexpected preview-password prompt; the second saved normally.
This is a reported device check, not a reproduction of the sign-in issue.
The preview gate is designed to expire 12 hours after password entry, but
the cause of this prompt was not confirmed. No repeat phone test is needed.

## Next review steps

Review a small sample of FCP and student learning content for accuracy,
sources and how uncertainty is described. This requires independent clinical
review; the device walkthrough is not a content sign-off. An independent
security review is a separate gate before widening access. Keep public
registration and live billing off, and anatomy paused.
