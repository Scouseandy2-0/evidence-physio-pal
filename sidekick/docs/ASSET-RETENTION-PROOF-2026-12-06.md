# Cloudflare asset retention: independent evidence and safe next step

**Keep the existing preview on `49165ebf` at 100%.** Do not deploy,
change routes, restage either main version, or replace its assets from this
procedure. Candidate `a0667ea8` and rollback `36b74f3d` remain inactive.

## What Cloudflare actually recorded

The filtered account Audit Logs show successful Dashboard
`POST /accounts/{account}/workers/scripts/physiosidekick-preview/versions`
at 14:53:50 and 15:20:15 UTC, aligned with the rollback and candidate
creation times. The log's raw-request view contains the method, endpoint
and status, **not** the multipart body or asset identity. Candidate
resource change history is unavailable for this event type. No asset
upload or retention field is attested by these records. This establishes
the version-only endpoint, not what was sent in `metadata`.

## Supported path A: explicit retention, preferred

The [Direct Upload guide](https://developers.cloudflare.com/workers/static-assets/direct-upload/)
and [multipart metadata guide](https://developers.cloudflare.com/workers/configuration/multipart-upload-metadata/)
both document `keep_assets: true` in place of an asset completion token.
The [inactive version endpoint](https://developers.cloudflare.com/api/resources/workers/subresources/scripts/subresources/versions/methods/create/)
links to that metadata guide. Use the version endpoint, **never** the
immediately deploying script upload. Strict binding inheritance fails if
a binding is absent in the **latest upload**, which may not be the active
version. Binding inheritance is not asset provenance. The asset
documentation does not name an explicit incumbent-version selector for
`keep_assets`. The latest version on main is currently one of the unproved
versions. Reusing that set blindly could preserve the wrong files.

Prepared `scripts/prepare-static-asset-retention.mjs`: emits the
documented multipart fields, sets `keep_assets:true`, keeps the exact
routing options and names of inherited bindings, and rejects unknown
configuration. The generated multipart contains no secret values or
D1 binding replacements. Main use requires a provider-verified asset set
for the exact incumbent and the verified inheritance source; the helper
does not trust an unauthenticated assertion and contains no main writer.
Do not widen the supported configuration list or omit any settings to
get an upload accepted.

### Isolated A/B probe, prepared but not run on Cloudflare

One new random-named test Worker; no D1, user data, billing or public
version URLs. Its temporary ordinary test route refuses all requests
without a generated fixture bearer and is enabled only after readback
confirms every route runs the Worker first. Create A (the active fixture)
and upload B (inactive and the latest). A and B serve different bytes at
a shared path and each provides one unique file. Upload C using the
documented exact-version request with `keep_assets:true` and
`bindings_inherit=strict`. Verify uploading B and C did not change A's
traffic. Then switch **only the disposable Worker** to C and classify
asset source with both positive hashes and the other set's expected 404.
Any API ambiguity, mixed inventory, unexpected route or binding stops the
experiment. The test removes the temporary Worker and independently
rechecks the existing preview. There is no main write path.

`node scripts/run-static-asset-retention-probe.mjs --approve-one-fictional-worker-only`
is for a later, separately approved Mac session, with the restricted
token supplied only via a hidden Terminal prompt. It is syntax-checked,
not accepted by a real Cloudflare account yet. The local fixture and
tests executed without credentials. A result of B would rule out
restaging from the current latest version. A result of A is useful
provider behaviour for that scenario, not a substitute for proving the
main version's exact inheritance source. If evidence eventually supports
new inactive main uploads, require one separate approval for the exact
replacement pair and preserve the current active traffic; only then
request traffic approval separately.

## Supported path B: complete manifest from authoritative files

The official flow is to register **every** path with its provider-format
hash and size, send only the requested file buckets, then attach the
completion token as `assets.jwt` to an inactive version. Do not also set
`keep_assets`. The completion token confirms upload completeness against
the submitted manifest, not completeness against the previous release.
Prefer pinned Wrangler to generate the provider manifest once an
authenticated full source inventory exists. The offline
`proveReconstructedTree` helper checks every path, SHA-256 and byte count
against that independent inventory before a rebuild. The live asset
upload archive or a full provider manifest for `49165ebf` was not found in
the release evidence. The 32 overlay pins and the disposable device
fixture are deliberately scoped and cannot be promoted as a replacement
inventory. Do not reconstruct or replace suspended anatomy assets.

## Consolidated decision

1. Reuse local evidence. The exact two dashboard saves, their settings,
   rollback, device footer pass and old fixture cleanup need no rerun.
2. When the probe has separate authority, allow only one expiring,
   fictional test Worker and its immediate cleanup. No main credential
   reuse or new billing/provider actions. Do not request a token in chat.
3. Only if full incumbent asset provenance is established may we
   present a new inactive pair for separate approval. Require same
   auth, settings, database, protected routes, compatible rollback,
   and no extra Version URLs. Otherwise hold the existing preview.
4. Reuse the [32-file post-promotion checker](PROTECTED-PREVIEW-PROMOTION-DECISION-2026-12-06.md#asset-retention-decision-and-post-promotion-smoke)
   after any later, separately authorised traffic change. Its exact
   candidate and floor IDs must be re-pinned and checked if new inactive
   versions replace the current pair. No automated DB rollback.


## Mac evidence and exact offline fallback checkpoint

The received paste starts partway through its JSON. Seven complete
Wrangler entries report 62 files and the same 62 recognised paths.
Their only difference from both 63-file reconstructions is
`/anatomy-practice.js`; no full provider hash manifest is in those
entries. The records for `1a87c61a` (source `781a33f`) and `10d2abec`
(source `3f0d2d8`) are earlier versions: neither source tree contains
that module. Git history first adds it in `8d675a2`, and the later
`2d5a81a` app imports it directly. The later build's Wrangler config
selects the whole `web/` directory with the Worker first and no tracked
`web/.assetsignore`. Do not remove the module or infer its absence from
the current protected preview. Unknown legacy paths and exact deployed
bytes remain unproved; the seven logs do not establish the staged
versions' multipart metadata or inheritance chain.

Reproduce `2d5a81a01efa0e7a1866a9ea1a2af284a698456b` with Node
24.22.3 on Linux, `npm ci` and `npm run build` in its `sidekick/`
directory. From the release-tools checkout use:

```
node sidekick/scripts/check-historical-asset-provenance.mjs --plan-fallback-manifest /path/to/rebuilt/sidekick/web
```

This prints the exact planned Cloudflare upload-session manifest inside
`requestBody`, after checking all 63 paths and byte fingerprints.
An omitted, extra or modified path fails closed. The planned set
includes the existing, unchanged anatomy bytes. It remains explicitly
labelled an offline fallback, not a match to the live manifest. The
existing Worker overlays stay separate; the fallback does not replace
any embedded candidate or typed rollback code.

Consolidated decision: if later provenance proves the incumbent set
and the provider can prove which version supplies it, explicit
retention remains available. Otherwise, an explicitly approved new
baseline is more auditable than inheriting an unknown set. Before
proposing any new baseline, identify the known legacy uncertainty and
verify every path on an approved protected disposable Worker, with
full anonymous denial for protected files, no public Version URLs,
exact bindings/runtime, and candidate/typed rollback on the same
fictional database. See the existing protected checker; the 32-file
overlay check is complementary, not a replacement for the full
inventory. No account write or activation is authorised here. Any new
inactive pair needs separate approval, and traffic is a later explicit
decision. No credentials or owner action requested now.
