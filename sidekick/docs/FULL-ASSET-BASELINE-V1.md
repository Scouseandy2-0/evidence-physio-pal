# Protected preview static asset baseline v1

**Paused by Andrew. The disposable candidate passed all 63 backing files and 32 overrides. Same-D1 hosted rollback is unverified. No replacement main upload or traffic approval.**
See the [current pause checkpoint and Work handover](PAUSED-WORK-HANDOVER-2026-12-06.md).
The incumbent `49165ebf` stays at 100%; keep staged `a0667ea8` and typed
rollback `36b74f3d`. No migrations, account/record changes, provider
activation, public routes, paid usage or anatomy work.

## Permanent baseline record

- [v1 release pins](../release/full-asset-baseline-v1.json) identify the
  exact 63-file manifest, candidate and typed rollback. The stable source
  inventory is the `fallback` section of the
  [file-by-file ledger](../release/historical-asset-reconstruction-2026-12-06.json).
  Every file has its size, SHA-256 and provider-format asset hash.
- The source is `2d5a81a01efa0e7a1866a9ea1a2af284a698456b`;
  use Node 24.22.3 and the pinned dependency lock. The local preparer
  seals the historical combined dependency notice so an OS-dependent
  optional package does not silently change bytes. The two generated
  browser bundles must still reproduce their exact hashes. The anatomy
  models, viewer, practice and attribution files keep their pinned bytes.
- There are 63 backing paths (14,711,291 bytes total; largest 5,624,592).
  Candidate and floor use the same backing manifest. The 32 approved
  candidate overlays are checked independently; do not substitute overlay
  files into the backing manifest. HTML/script references, manifest icons
  and 32 reachable browser modules were checked for both the base and the
  effective candidate, including lazy viewer/export modules.
- Future static releases should copy this recording pattern: seal a new
  manifest with its source/lock/Worker pins and explicit added, changed
  and removed paths; validate in protected QA and keep the previous
  compatible typed floor and its manifest. Record the provider upload
  receipt and version IDs privately without tokens or account material.
  `v1` stays local-only until an approved staging session proves attachment
  to the replacement pair. Never use it as evidence of historic retention.

## Known routes and the coverage boundary

The retained Worker modules supply login/logout, owner setup, passkey
routes, account and workspace APIs, and asset aliases, independently of
the backing manifest. The manifest includes the home document, support,
terms, cancellation, privacy, storage, branding, application modules,
exports and existing anatomy. The legacy Apple touch and favicon aliases
are translations done by the Worker, not omitted backing files.

The full test uncovered a legitimate exception to raw-byte comparisons:
the archived Worker appends exactly one `/owner-account.js` script tag
to the signed-in home HTML. The script itself is embedded in the Worker,
not a missing static file. Keep both unchanged. The check now verifies the
original shell with only that known insertion removed and separately
verifies that the script is protected and matches its archived bytes.

No specific missing dependency was found in the audited application.
This does **not** prove the running preview never had other, unreferenced
legacy paths or different historical bytes. Archived exports, local
review prototypes and the independent anatomy prototypes are not part
of this release. Do not promote on the claim that these 63 files are
a recovered inventory of the incumbent. A proposed new baseline must
carry this limitation explicitly; any discovered required legacy path
blocks it until included and verified.

## One Mac session, separate permissions

Keep the same reviewed checkout and private results folder for this
sequence. A passing step never authorises the next one. No token or
credentials in chat. No unqualified approval permits main traffic.

1. **Local package, no credentials.** With a clean checkout and Node
   24.22.3, run
   `bash scripts/start-mac-full-asset-baseline.sh --prepare "$HOME/psk-baseline-v1-local"`
   from `sidekick/`. It builds the historical source in a detached
   worktree, checks the lock and full tree, verifies the exact scoped
   code/rollback, resolves known dependencies, and rehearses the
   fictional fixture. Use a fresh folder; a failed package is not a
   release input.
2. **Protected disposable QA only, separate approval.** Run the same
   launcher with `--approve-one-disposable-qa` and a fresh absolute
   folder. It repeats the local preflight before asking for a temporary
   Project Sherlock token via the hidden input. The inherited fixture
   runner checks the main incumbent, disables all version URLs, and
   creates one fresh temporary Worker and one fictional D1. Each
   version must pass 63 backing hashes, the outer gate and original
   preview gate. The candidate must also pass 32 effective overlays,
   the embedded owner script, the private footer pages and a fictional
   save. Switch only the fixture to rollback on the same D1 and verify
   typed records, isolation and stale-write rejection. The QA-only
   byte-check route is never part of the main modules. Require the
   redacted receipt with matching v1 pins, both variants, cleanup and
   unchanged incumbent. Any cleanup discrepancy stops the session.
3. **Inactive pair, separate main-write approval.** No staging until
   the full QA receipt passes and the owner has approved the named
   replacement pair with the legacy uncertainty disclosed. Read the
   incumbent and latest upload before writes: assert the protected
   account/Worker, sole incumbent at 100%, same binding names and
   types, config, database ID, flags off and Version URLs disabled.
   Distinguish the active incumbent from the most recently uploaded
   version; strict inheritance resolves against the latter. Abort if
   it cannot be proved equivalent for required bindings/settings, not
   merely if it looks similar in the dashboard. Preserve all ancillary
   modules and secrets by reference or stop; do not construct a fresh
   main Wrangler config from defaults.
   - Use the exact `requestBody` from `manifest-plan.json` for the
     approved Worker upload-session request. Compare its SHA-256 with
     the v1 pin; it must describe all 63 paths. Send only the requested
     hash buckets, with original bytes and correct Content-Type. Never
     add a path from a local scratch directory. Keep the completion JWT
     in memory only. Use a fresh verified session for the second version
     if the token is expired or cannot be reused.
   - Create the **floor first**, then the candidate, via version-only
     `POST /accounts/{account}/workers/scripts/{name}/versions?bindings_inherit=strict`.
     The reviewed offline factory `full-baseline-version-metadata.mjs`
     builds exact-module multipart data with `assets.jwt` and the
     preserved routing config. It deliberately has no Cloudflare network
     writer. Do not set `keep_assets` or use the immediately deploying
     script PUT. Ensure Version URLs stay disabled; never shorten a
     failure path by changing settings or traffic. Save the manifest,
     successful version responses/IDs (sanitised), and settings readback.
     Compare both against the known protected reference with
     `node scripts/verify-main-inactive-scoped-pair.mjs FLOOR_UUID CANDIDATE_UUID --full-baseline-v1`.
     Its version comparison proves shape and code, not asset attachment
     in isolation: the manifest upload receipt is also required.
4. **Promotion, separate approval of exact IDs and rollback.** Present
   the v1 manifest, protected fixture receipt, verified inactive pair and
   unknown legacy caveat together. Only after that explicit traffic
   decision promote the reviewed candidate at 100%. Do not change
   bindings/settings, apply migrations or activate features. Run
   `bash scripts/run-promoted-scoped-preview-readonly.sh CANDIDATE_UUID FLOOR_UUID`
   for the existing Chrome sign-in check, protection, pinned overlays,
   owner script, and the Help & Support, Terms and Cancellation pages.
   A mismatch stops release and invokes the approved response: switch
   only to the verified typed floor if previously authorised for this
   promotion. Never restore D1, change real records, or revert to an
   incompatible Worker. Read back 100% and both protected URL settings.

Reference: [Cloudflare direct upload](https://developers.cloudflare.com/workers/static-assets/direct-upload/),
[version-only metadata](https://developers.cloudflare.com/workers/configuration/multipart-upload-metadata/),
[Free limits](https://developers.cloudflare.com/workers/platform/limits/).

## Separate tracks

Stripe test-only verification still needs its own approved sandbox clock
session; use the existing signed-handler/renewal/failure/expiry handoff.
Research activation retains the existing caps, read-only fallback,
and separate typed-D1 rollback prerequisite. Neither track is part of
the baseline manifest or the main approval.

### 6 December hosted candidate result and narrow rollback follow-up

The owner-run `701aedd` session passed the hosted 63 backing files,
32 effective overlays, anonymous/protected access checks, legacy aliases,
the owner account script and fictional candidate save. The candidate was
`514db973-a28c-4d36-9510-cc274fdb6743` on a now-removed disposable Worker.
The runner stopped during the rollback phase before printing its asset
pass. The old receipt has no smaller failure step, so no cause is
asserted. It verifies both temporary removals and confirms the main
incumbent stayed at 100%; it is not a full release receipt.

Only the remaining transition is eligible for the targeted follow-up.
`scripts/start-mac-full-baseline-rollback.sh` finds the exact earlier
receipt and reuses the candidate asset evidence from that transcript,
with the original module bytes and full manifest independently rechecked.
A fresh fictional D1 is necessary because cleanup deleted the first one.
Recreate only a candidate sign-in and fictional save to feed the rollback,
then verify the same D1, 63 fallback hashes, typed data and stale-client
protection; remove both disposable resources. It does not repeat the
candidate's full hosted inventory or overlay scan. The QA-only wrapper
marks authenticated test responses by phase so a stale edge response can
never certify rollback, and prints only the failed step/category and a
safe pathname or HTTP status when applicable. No main module or active
deployment changes, and no raw Wrangler or credential data in the receipt.

The targeted `76f8bbb` run did not reach rollback. The new candidate
fixture passed its first phase-marked readiness probe, then returned a
404 where one of the anonymous application gate reads required 401.
The receipt did not record which route or whether the 404 came from
Cloudflare, the QA wrapper or the application, so it does not establish
a cause. Candidate and rollback receipts are null for that attempt.
Both temporary resources were removed; the incumbent and disabled
Version URLs were confirmed unchanged. Keep the original candidate pass.

The follow-up fixture now proves provenance even for anonymous denials
with a QA-only phase marker; the 404 never counts as a successful 401.
It records the failing safe route and status in the redacted receipt.
Only reads may be retried, and only on an exact Cloudflare 1042 routing
signature or a known stale candidate phase during rollback. A marked
application 404 or other unattributed response stops immediately. No
sign-in POST or workspace PUT is replayed. The exact application Worker,
static manifest, prior evidence and required approval scope do not
change. No fresh fixture has been started after this receipt.
