# Recover the original Cloudflare asset upload, not the Worker version list

No hosted experiments in this task. Keep `49165ebf` at 100%, preserve
inactive `a0667ea8` and typed rollback `36b74f3d`. Do not alter any
record, setting, feature flag, public route, billing or anatomy.

## Recovered history

| Evidence | What it establishes | Limit |
| --- | --- | --- |
| [2 December receipt](autonomous-2026-12-02.md) and source `8d675a2b6777f9ce1acbaaa289510a175bf4b841` | Mac Wrangler deployed Worker `7b370646-4a95-4650-bccd-bc1fe21a69d1`, using `web/` as the full asset directory. The six changed uploads were transfer deltas, not the list of all hosted paths. | No original manifest is in that receipt. |
| [Later 2 December reports](bess-source-update-2026-12-02.md) and [owner-confirmed BESS release](owner-signoffs-2026-12-02.md) | `ba0545e` workflow-checks release and then the pinned `2d5a81a01efa0e7a1866a9ea1a2af284a698456b` BESS release followed the first upload. The later owner-run command and actual signed-in release label are recorded. | The full guarded runner would produce a fresh asset manifest, but the later provider version ID was not independently matched to its Mac upload; the 19 checks were public smoke checks. |
| [Guard](GUARD-RELEASE-2026-12-03.md), [recovery sender](recovery-sender-cutover-2026-12-04.md), [knee copy](PROTECTED-KNEE-COPY-HANDOVER-2026-12-05.md), [CPD](PROTECTED-CPD-PAIR-RELEASE-2026-12-05.md) and [scoped promotion](PROTECTED-PREVIEW-PROMOTION-DECISION-2026-12-06.md) | Later protected releases document code-only, binding-only or embedded-file overlays, not replacement-directory uploads for those individual events. The 3 December guard based its archived code on the BESS source. | This does not prove an unbroken asset-manifest chain or cover an undocumented upload. Cloudflare's version-save audit did not record an original asset manifest or the exact retention option. |

GitHub had no published release archives and no Actions push workflow
runs at either pinned historical source SHA. The historical workflow
built and checked packages but did not archive the upload directory.
The repository-wide artifact listing returned only a later guard smoke
artifact, not a December 2 upload package. The older referenced CI run
had no artifacts. The available conversation receipts did not provide
the full upload inventory. No Mac computer was attached, and the exact
runner retained `deployment.txt` and `deployments-before/after.json` in
its **Mac-only** backup folder, alongside private items that must not be read.

### Why the Wrangler log matters

Pinned Wrangler 4.169.1 builds a full manifest from the configured
directory before requesting changed-file buckets. Its debug request
INIT can contain a JSON body for the exact
`/workers/scripts/physiosidekick-preview/assets-upload-session`
POST. If present, that body supplies every declared path, provider hash
and size, unlike the changed-file lines. The Mac scan extracts just
that manifest shape. It omits raw request bodies, headers, credentials,
unrecognised paths and private application material. The matching
deployment receipt and chronology are still necessary to prove that
the registered manifest was attached to the relevant Worker and retained.

## Offline reconstruction and a proposed fallback baseline

Pinned Node 24.22.3 and lockfile builds reproduced 63 paths for
`8d675a2` and 63 for `2d5a81a` in isolated Linux environments. Two
independent `2d5a81a` builds matched on every path and SHA-256. Six paths
differ between the earlier and later local reconstructions: app, help,
index, learning library, learning packs and styles. Both unchanged
checked-in GLBs passed their existing checksums; no model was downloaded,
modified, substituted or developed. The other three generated paths
include the viewer bundle, export bundle and dependency notices.
The [sealed local reconstruction ledger](../release/historical-asset-reconstruction-2026-12-06.json)
includes file sizes, SHA-256 and the matching 4.169.1 manifest hash
formula (BLAKE3 of base64 contents plus suffix, truncated to 32 hex).

Use the later tree as a **candidate base layer**, not a drop-in live
replacement. Combine its existing, unchanged web dependencies with the
known exact Worker overlays; audit all entrypoints and dynamic imports,
freeze the generated licence notices for that build platform, and compare
against the recovered provider manifest and any later registered manifest.
Generated notices differ with platform-dependent dependencies on other
builds, so Mac and Linux equality is not inferred. Unknown legacy paths
must be identified or expressly resolved before proposing an exact
replacement. No approval request for restaging or traffic while that
uncertainty remains.

Local verifier: `node scripts/check-historical-asset-provenance.mjs
--report sanitised-report.json` compares any discovered full manifest to
the archived fingerprints; `--fallback-tree <build-web-dir>` rejects
missing, extra or altered files. Neither step authorises deployment.

## Single remaining Mac step

Use the one read-only launcher pinned to the repository commit supplied
in chat. It scans only named app build folders, approved receipt filenames
and Wrangler logs dated 1–6 December. It lists only recognised asset paths,
approved hashes and deployment identifiers. It skips symlinks, private
exports, browser data and credentials; archives are flagged, not opened.
No Cloudflare token, auth changes, network calls inside the scanner or
deployment. Send only its sanitised JSON result, not raw log files or backup
folders. Further operator action depends on whether the result identifies an
authoritative manifest and links it to the active version's lineage.
