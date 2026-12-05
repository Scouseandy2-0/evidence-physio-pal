# Protected knee osteoarthritis wording update

Status: **deployed to the protected preview as `e7de026e` at 100%.** The preparation receipt and gates below are historical; see the deployment addendum. Source change `5f496b7`
updates one FCP discussion check and bumps that pack's draft version. The
revised wording received favourable sample feedback, not a whole-pack
clinical sign-off. The other supplied items, clinical review flags and
source references remain unchanged.

The dashboard showed `4abd765a` at 100% on the protected preview on
5 December 2026. The hosted anonymous smoke run passed all 23 checks; the
learning-packs.js asset is still protected. The cloud browser was prompted for
the preview password when retrieving it; an authenticated host asset checksum
was **not** obtained. No settings, bindings, secrets, accounts, records or
traffic changed. Public registration and live billing remain off.

## Exact candidate and evidence
- Reconstruct `154e8f2f` using `node scripts/prepare-protected-sync-hotfix.mjs`
  from `sidekick/` in a fresh checkout. Append the decoded
  `release/ui-batch-2026-12-05/appendix.b64.txt` as bytes without reformatting.
  The resulting incumbent SHA-256 must be
  `a821d243c3437b2a34c2e04de5a1f766c3f8c98d2e2d1e272cb9a37d02fcf425`.
- Add only the byte-exact [knee appendix](../release/knee-copy-2026-12-05/appendix.txt).
  Appendix SHA-256 `af17ccef0a715ba97121a559c5fcad9abb59db7c1e8613c5e3c8a89d9b8f9940`.
  Candidate SHA-256 `9fe35caa16634a8eb4b439602e192f3217a9d5e635c475f24130564e6cff1968`.
  Compressed candidate: 301729 bytes.
- Only an already-authorized, same-origin, no-store GET for
  `/learning-packs.js` with the exact expected bytes can change. Before
  `13e4cf88daa60d733d20065ad7b05aa1f734396eab86c5b34bfb78debd00be23`;
  after `de635ce5bef0a91564d79040cc8c611c83a046b94ad950744486e1eafc882463`.
- 3 learning-pack unit tests, candidate syntax check and 22 local Workerd/D1
  checks passed across the exact candidate and rollback with a fictional
  account: signed-out denial, sign-in, correct asset bytes, unchanged unrelated
  asset and query requests, and untouched fictional workspace.

## Remaining release gate
1. Verify the exact active source and unchanged settings using the
   [protected release runbook](PROTECTED-PREVIEW-RELEASE-RUNBOOK.md).
   Obtain the expected signed-in before-asset checksum without anyone sharing
   credentials or touching records.
2. Save the candidate as inactive; verify the saved source SHA and confirm the
   incumbent remains at 100% before promoting. After promotion verify the
   signed-out smoke and signed-in after-asset. Stop if any source hash differs.
3. The exact rollback is `4abd765a`, not an older Worker or a database backup.

Independent clinical review of the remaining content and a separate security
review remain open. [UK terms and cancellation draft](UK-PAID-LAUNCH-POLICY-DRAFT-2026-12-05.md)
remains unpublished. No wider access or sales were enabled.

## Deployment addendum

The owner's signed-in Chrome download matched the pinned before-asset
SHA-256 exactly. Cloudflare's active editor source matched the pinned
`4abd765a` incumbent SHA-256. The verified candidate was saved as
`e7de026e` without traffic; the editor was reloaded and the saved bytes
matched the pinned candidate SHA-256. The deployment table showed the
candidate Ready and `4abd765a` alone at 100% before promotion.
After promotion, Cloudflare showed `e7de026e` Ready at 100%, with
`4abd765a` still Ready as rollback. The 23 post-deploy signed-out
checks passed. A fresh signed-in Chrome download matched the pinned after-asset
SHA-256 exactly, confirming the revised wording bytes are served by the preview.
No settings, bindings, scheduled jobs, credentials, real records,
public signup or live billing were changed.
