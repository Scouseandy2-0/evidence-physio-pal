# Reproducible sealed release verification

Local engineering resumed under the 8 December 32-section programme on
10 December. No cloud operation is authorised by this document.

Run from any checkout, including a tree with later feature development:

```sh
node sidekick/scripts/prepare-sealed-release.mjs /absolute/new/private-output
```

The single command builds the **sealed fcdb65b** source in a detached worktree,
reconstructs the independently pinned historical backing assets, verifies
candidate/floor/lockfile/manifest hashes and rehearses both wrappers against
one fictional SQLite database. Locked npm dependencies require network;
application/provider/Cloudflare operations are not performed. Provider secret
variables are removed from child environments. Existing anatomy is preserved
byte-for-byte; there is no new anatomy processing. No Actions job is needed.

The output contains the complete package, private build log and machine-readable
`local-release.json`. A failed step creates `FAILED.json` and no passing receipt.
The detached source worktree is removed before a successful receipt is issued.
Features in the calling checkout cannot enter this package. A new feature
release needs new pins and its own approval/evidence; never update old pins to
make a mixed build pass.

## Verified scope

On Node 24.22.3 the full pipeline passed with 63 backing files, 32 overlays,
protected owner script, legacy routes, fictional sign-in/save, same-D1 rollback,
account isolation and stale typed-write rejection. Original candidate hash
`d4fc43034086d781e0b00130543f2cafd466fc3798a27aa50d907410bcdc5320`,
floor `50253435b339328f3a66aa0943900d365a31a17c381c4678724e41a0f378ce2f`,
manifest `8f47e119cd0aec166f54caaee4a5c57a7dd9a38928e4c34b3b0c41f74b235094`.

Seven focused guard tests passed, including injected application 404 versus
expected 401 (fails immediately with safe route/status evidence), stale candidate
reads during rollback (wait for actual floor) and no POST/PUT replay.
These distinguish local competing responses; they do **not** reproduce or solve
the unattributed historical hosted 404. No new hosted fixture was started.

## Architecture decision

Retain one protected Worker and existing D1, with one complete versioned backing
manifest, exact candidate and typed-compatible floor. Consolidate entry points
around existing verified builders rather than add a deployment platform, public
preview URL, database restore, new service or another ad hoc upload path.
The current pipeline automates local preparation only. The supported version-only
metadata builder remains separate from a cloud writer. Staging and traffic are
separate approval decisions; no automatic promotion is appropriate yet.

The smallest remaining hosted diagnostic is the existing targeted rollback
launcher: recreate only fictional sign-in/save on a fresh disposable D1, switch
the fixture to the exact floor on that same D1, require phase attribution, hash
and data checks, then verify removal. Preserve the prior candidate inventory
pass. Separately resolve residual historical inventory uncertainty before main
staging, then approve an exact inactive pair and finally traffic. See the single
[current checklist](CONSOLIDATED-LAUNCH-GATES-2026-12-06.md).
