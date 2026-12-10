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


## Workspace execution of the approved old-pair diagnostic

`workspace-hosted-rollback.mjs --prepare /absolute/sealed/package /new/private/output`
prepares a detached **fcdb65b** source, installs locked dependencies in place and
builds it. No cloud operation. The adapter verifies the original reviewed runner
SHA `0e587dd0c66096a98bc5e744cd2e442d89625e1efeec0f94ebcf8ae3dc9d5c83`.
Its only runner substitutions admit bounded RFC 6750 OAuth bearer syntax and
turn off Wrangler disk logs. Exact application modules, fixture, preflight,
phase/provenance, hashes, data checks and guarded cleanup are unchanged.
Three focused adapter tests passed; preparation retained original candidate
`d4fc4303…`, floor `50253435…` and manifest `8f47e119…`.

The prior-eligibility reference is transparently attributed to the pinned
handover (SHA `2533cf89c792229987b0042cdfbeed2e7c29f0c4716cb11d6dfa358e1e41a6f8`),
original `701aedd` run and Andrew's explicit acceptance. The raw Mac receipt is
not available here. This preserves the accepted 63-file candidate inventory;
it does not invent a recovered provider receipt or expand legacy provenance.

After owner approval of the actual Cloudflare device OAuth screen, `--run
/absolute/prepared/output` retrieves the maintained CLI's OAuth token privately
in memory, runs the unchanged targeted test once, and logs out/revokes refresh
access afterwards. Request only `account:read workers_scripts:write d1:write`;
Wrangler also requests `offline_access`. These permissions are account-wide,
not limited by Cloudflare to the disposable names; the pinned runner enforces
the task boundary. No billing, DNS, routes or default umbrella scope is requested.
Provider JSON/tokens must never enter tool output, Git, chat or logs. All
provider CLI commands set `WRANGLER_WRITE_LOGS=false` and telemetry off.

Preparation and the approved old-pair hosted execution are complete. Shared
Chrome sign-in and command-line OAuth worked; see the hosted close-out below. The new integrated
feature pair is excluded. Its hosted QA, main staging and traffic remain separate
approval gates. If access or preflight fails, preserve the redacted result and
do not launch another disposable fixture speculatively.


### Workspace transport correction (verified 10 December)

The first approved workspace invocation stopped in **read-only preflight** at
the CLI status command, before any remote create/upload. The runner's deliberately
minimal child environment had removed the host's required proxy transport.
With the same credential and command, the original minimal environment returned
`fetch failed`; preserving the host transport returned the expected full incumbent
at 100%. [Sanitised comparison](../qa/evidence/workspace-cli-transport-2026-12-10.json).
This establishes the workspace CLI failure, not the older application HTTP 404.

`--resume-read-only /absolute/prepared/output` accepts only the preserved failed
receipt with null before/candidate/rollback and no created-resource identifiers.
It reuses the already prepared source/package, preserves the failed receipt and
writes a new exclusive continuation directory. A further bounded adapter passes
only host proxy/CA settings into CLI children. The one new regression check proves
all diagnostic bytes outside that environment insertion are unchanged. It does
not change app authentication, Worker modules, test/cleanup logic or release pins.
Original three adapter checks still pass; the 900 application checks are retained.
No completed feature test or full release preparation was repeated.


### Hosted close-out

The [10 December receipt](../qa/evidence/sealed-hosted-rollback-2026-12-10.json)
records candidate `1c081142` and same-D1 rollback `54d6bd03`, authentication and
phase/serving-version attribution, all required 63 rollback hashes, typed records,
isolation and stale-write rejection. Both temporary resources were removed and
verified absent; main `49165ebf` remained at 100%, extra Version URLs off. CLI logout
completed and supported token retrieval subsequently reported not logged in.
The sealed worktree was removed. Earlier candidate 63/32 inventory stays credited
to the original accepted run. No claim of historical 404 diagnosis, unknown legacy
inventory acceptance, integrated candidate hosted proof or physical-device acceptance.
The single approved old-pair diagnostic is fulfilled; do not repeat it.
