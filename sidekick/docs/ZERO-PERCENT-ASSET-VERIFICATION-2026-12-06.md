# Three safe paths to resolve protected-preview asset retention

**No deployment or upload in this checkpoint.** Current serving
`49165ebf`, staged candidate `a0667ea8`, typed rollback `36b74f3d`.
Device footer acceptance, existing QA and cleanup remain valid.
No public links, provider flags, live billing, D1 writes or anatomy work.

| Path | Provider-supported operation | What it establishes | Decision |
| --- | --- | --- | --- |
| Explicit retention | Inactive version POST with `keep_assets:true` and strict binding inheritance. | Preserves the selected predecessor's asset set. It is not proof that the predecessor is the serving incumbent. Both dashboard upload audit events lack body/asset identity. | Do not chain a main upload from the current unproven latest. The fictional A/B/C fixture can distinguish active-versus-latest source safely when separately authorised. |
| Complete manifest | Rebuild against a verified full deployed inventory, then use pinned Wrangler to register all paths/upload buckets; attach the completion token to a new inactive version. | Exact new manifest, plus preservation only if compared with the verified old set. | Strongest full-inventory proof, but missing original deployed inventory or exact archive. The recorded 2 December full deploy is a lead, not a match: its Git tree has 60 committed web paths plus generated assets and does not establish later Cloudflare inheritance. No protected backup or patient data is needed for this inquiry. |
| 100% incumbent + one 0% target | Add one already staged version to the current deployment at 0%; explicitly select it on existing authenticated requests. | Can prove exact serving version, sign-in enforcement, every named file that responds, and matching bytes for known inherited paths without uploading new versions. Cannot enumerate unknown paths or inspect inherited files hidden by Worker overlays. | Preferred if the goal is to verify the staged versions' **observable** behavior. It does not, by itself, satisfy the separate demand for full inherited-set proof. |

[Cloudflare documents the 100/0 override](https://developers.cloudflare.com/workers/versions-and-deployments/version-overrides/)
and the [deployment limits](https://developers.cloudflare.com/workers/platform/limits/).
No pricing add-on is listed for version overrides; this plan uses existing
Workers Free invocations and filtered Wrangler tail only. Wrangler tail
can work without persistent Workers Logs; current real-time access,
sampling and serving-version field must pass the incumbent-only preflight.
Do not enable paid Logpush, buy additional traffic, change logging settings
or infer this account accepted any 100/0 change. Existing guarded
`workers.dev` origin only. The 0% member is callable by someone who knows its
ID and supplies the header, so the ID and header are **not** a security
boundary. Matching inherited authentication and an exact-version anonymous
denial are mandatory. Keep extra Version URLs off. A header ignored by the
edge can return a successful response from the incumbent. Never accept
that response as proof of the target.

## Ready, single staged procedure (requires separate approval before changing membership)

**Optional isolated liveness proof first:** re-use the no-D1 test Worker
from the [asset retention procedure](ASSET-RETENTION-PROOF-2026-12-06.md)
with `--include-zero-percent-probe` after approval. It uses a fixture-only
`QA_VERSION` Cloudflare runtime binding to prove the serving UUID, verifies
the incumbent stays at 100%, proves anonymous denial and the changed/missing
fictional files, restores A, and can then continue the existing keep-assets
probe. Only the fixture may be mutated, and it is removed at the end.
This optional control-plane experiment has not been run remotely.

1. **No-write preflight.** From the pinned checkout's `sidekick/`, use Node
   24 and existing Wrangler sign-in, with no API token exported:
   `node scripts/verify-zero-percent-assets.mjs --preflight`.
   This does one anonymous, nonce-tagged source request on the incumbent.
   The filtered Wrangler trace must return the exact incumbent UUID and
   the real 401, and the deployment ID must be unchanged. If the OAuth
   session cannot tail, the trace lacks version or status, or the Worker is
   sampled, stop without touching deployment settings. The checker does
   not capture headers/cookies or retain full trace logs.
2. **One distinct approval, if warranted.** Approval must cover altering
   **membership only**, both known saved versions tested one at a time
   at 0%, and immediate return to the incumbent alone on success or
   failure. Not an approval to send normal traffic to either version,
   change authentication, or relax the full-asset requirement. Verify
   Cloudflare account and normal protected route, existing settings and
   both Version URLs off before starting. From the home folder, with
   exact version IDs and the existing Wrangler session, the documented
   version-deploy shape is `wrangler versions deploy A@100% B@0%`
   (pin Wrangler 4.169.1 and `--name physiosidekick-preview`); do not
   batch three members or use the general version upload/deploy script.
3. **Check candidate then remove it; repeat for floor.** After each 100/0
   readback, run `node scripts/verify-zero-percent-assets.mjs candidate PLAYWRIGHT_DIR`
   (or `rollback`), with operator-local pinned `playwright-core@1.58.2`
   in a private temporary directory and existing Chrome. Sign in once
   normally; then the tool closes the page and uses only the browser's
   private same-origin GET context. Its separate anonymous context
   checks app code, workspace (status only), and the three footer routes.
   Match every read by unique URL to its Cloudflare runtime version and
   status. It verifies all 32 candidate overlay pins and footer headings,
   plus any independently identified additional fall-through paths,
   and compares rollback files against the incumbent. A missing trace,
   drift, mismatch or unexpected response stops the procedure. Immediately
   return to `49165ebf` alone at 100% and read back that configuration
   **before** including the next target and once again at the end.
   A read-only checker must never apply or roll back traffic itself.
4. **Full set remains a distinct invariant.** The verification receipt
   explicitly distinguishes observable paths from the **full inherited
   asset manifest**. A definitive full-set route is a provider-attested
   static asset set identity matching the incumbent and both saved
   versions, or an authenticated original full upload archive to build
   an exact manifest and stage a new pair under a separate approval.
   After all required evidence and a distinct 100% promotion approval,
   reuse the [32-file post-deployment checker](PROTECTED-PREVIEW-PROMOTION-DECISION-2026-12-06.md#asset-retention-decision-and-post-promotion-smoke).
   Do not promote on a successful 0% receipt alone.

## Prepared owner-free work and remaining evidence

Local tests exercise wrong weight, a third deployment member, ignored
override returning plausible bytes, missing/incorrect trace, anonymous
access failure, altered footer/asset hash, absent rollback file, and paths
outside the static test scope. Both fictional packages also passed Wrangler 4.169.1 dry runs
with their ASSETS and Version Metadata bindings, without credentials.
The legacy Wrangler source was checked for
the documented exact-header filter. No hosted override, provider logs or
manifests, authentication change, token request, volume test or supplier
contact was made. All independent work stayed off main.

If provider attestation is needed, a scoped Cloudflare support enquiry
can ask whether the archived asset set ID is exportable or the earlier
version-only dashboard saves can be traced to an identical asset set.
Ask only about version IDs and asset metadata, not D1, cookies, keys or
user content. Do not send on the owner's behalf without authorisation.
