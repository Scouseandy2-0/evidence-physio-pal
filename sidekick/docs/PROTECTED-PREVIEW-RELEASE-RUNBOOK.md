# Protected preview: repeatable usability-only releases

**Latest verified protected release (5 December 2026):** [e7de026e at 100%](PROTECTED-KNEE-COPY-HANDOVER-2026-12-05.md), with `4abd765a` as its compatible rollback. The [CPD pair](NON-CLINICAL-CLOSEOUT-2026-12-05.md) is only a local candidate. The app.js-only rehearsal below reconstructs the older e8645bc5/8ea98d07 pair; it does not authorise or select a future incumbent.

**Historical verified state, 5 December 2026:** Cloudflare shows the protected preview
on `8ea98d07` at 100%. The previous same-owner usability release
`d8865c6d` is still Ready and is the rollback for that deployed version.
Both packages preserve the byte-for-byte accepted owner backend and the
recovery sender configuration. This check did not deploy or roll back live
traffic. Do not infer external security sign-off or public readiness.

## Reconstruct the last verified app.js-only pair

From `sidekick/` using Node 24:

```sh
node --test tests/protected-appjs-rehearsal.test.js
node scripts/protected-appjs-rehearsal.mjs --rehearse
node scripts/protected-appjs-rehearsal.mjs --prepare
```

The new script starts from the verified `8ea98d07` artifact and applies only
the historical `/app.js` additions. It cross-checks the transfer copy against
its JSON anchors. It requires exact source hashes for `e8645bc5` and
`8ea98d07`, keeps their shared owner backend, and writes a fresh
`dist-appjs-rehearsal/` only for `--prepare`. The script uses no provider
client or Git history and does not compare against today's changing app.js.
The release workflow runs the drift tests, reconstructs both packages in
a fresh workspace and syntax-checks each. Workflow runs are local rehearsal
evidence only; GitHub does not contact Cloudflare, change traffic, or use
account credentials for these steps.

## Historical local rehearsal (8ea98d07 and d8865c6d)

From `sidekick/` using Node 24:

```sh
node --test tests/protected-preview-release.test.js
node scripts/protected-preview-release.mjs --rehearse
node scripts/protected-preview-release.mjs --prepare
```

Rehearse is read-only and uses no provider connection. Prepare writes the
reconstructed current and rollback packages plus a local receipt to a fresh
`dist-protected-rehearsal/`; it will not overwrite an existing copy. The
SHA-256s must match the accepted release receipt. Both packages keep the
same exact backend, and the pinned asset transformation can affect only
protected app.js, styles.css and portfolio-exports.js responses. The
historical transition was played back in memory, not by switching Cloudflare.

For a new change, diff against the current branch head, isolate just the
requested feature, rebuild with `scripts/build-usability-overlay.mjs`, and
run `scripts/check-usability-overlay.mjs` with locked app and runtime
dependencies, plus affected tests. Package and review that exact final
output before treating it as a candidate. If the backend, bindings,
transformation code, migration needs or entitlement settings change, stop:
this release lane is not the authorization or acceptance path for those
changes. The default engineering-source promotion block remains in force.
Do not run the default deploy script, apply migrations, change secrets, or
enable invitations/billing as part of this path.

## Dashboard handoff for a separately approved future release

1. Recheck branch head and exact Cloudflare Worker on the existing protected
   origin. Freshly verify one active version at 100%, its source checksum,
   the known ASSETS and D1 bindings, both billing flags off, and no cron or
   version preview URLs. A version prefix is acceptable only when it is
   unambiguous in that exact Worker; pair it with exact checksum readback.
   Do not retrieve secret values, workspace rows or raw logs. Preserve the
   incumbent as the rollback target for the *new* candidate; the older
   historical rollback is not the default for future releases.
2. **Save as a new version without deploying.** Reload the saved version
   and read back its source checksum. Verify its version is Ready and
   positively identified, its settings match, and the original still has
   100% traffic. Missing evidence, stale readback, changed active traffic or
   unexpected hashes mean stop; do not rebase automatically or guess an older
   version. Record the checks before moving traffic.
3. On the narrowly approved release, promote only the verified version.
   Confirm 100% traffic on it, then run `node scripts/check-hosted-preview.mjs`
   and the changed-feature check. Record signed-out, local fictional, and
   real-device evidence separately. Keep records and recovery untouched.
4. If a release check fails, stop and record it. Before rolling back, verify
   no other version moved traffic, the designated prior version still has
   the expected owner-compatible source and the bindings/settings are
   unchanged. Restore only that version and re-run the signed-out checks.
   If that recovery fails or runtime/schema drift exists, escalate rather
   than selecting a password-only fallback or restoring an old D1 snapshot.

### Optional structured operator receipt

`node scripts/protected-preview-release.mjs --check staged PRIVATE.json`
validates a **fresh, manually observed** redacted record (also accepts
`before`, `after`, `rollback`). It checks shape and consistency, not the
authenticity of dashboard observations. It never updates the provider.
Use the expected current and separately approved candidate version/source
hashes from their receipts as policy; do not fill them from an unknown
active deployment simply to get a pass. The JSON shape is illustrated
by `tests/protected-preview-release.test.js`. Specifically:

- top-level `policy` contains the exact `target`, `origin`, `incumbent` and
  `candidate`, each version record with `version` and `sourceSha256`.
- `observation` contains the exact `worker`, `origin`, UTC `observedAt`,
  `active` (one version plus source SHA-256 at `percent:100`), `settings`,
  `savedVersion` (the exact version/source plus `ready:true` during
  staging and after promotion; otherwise null), and `smokeChecksPassed`
  (true only for after/rollback, after successful checks).
- No credentials, account data, raw provider responses or request cookies
  in receipts. Keep the verification file private. A historical passing
  receipt does not prove current Cloudflare state.

Current rehearsal evidence: 16 tests passed, including configuration and
auth drift, split traffic, stale or wrong target, mismatching artifact,
closed billing and incompatible rollback refusal. The test workflow has
no Cloudflare credentials or deployment permissions.

The current and rollback packages also each passed 28 isolated workerd/D1
checks (56/56 in total) using their exact corresponding historical web
source where appropriate: signed-out gates, synthetic owner sign-in and setup,
expected asset output, and untouched fictional workspace. This is live-version
inventory plus local rollback rehearsal, **not** a live rollback or a device
test. No Cloudflare resource, account record or settings were changed.
