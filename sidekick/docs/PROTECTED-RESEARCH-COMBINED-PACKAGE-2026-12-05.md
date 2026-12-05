# Combined protected research package

## Reconciled, locally verified

Andrew supplied signed-in appraisal.js, learning-documents.js and workspace-data.js. The original bytes matched historical Git blobs exactly; no captured session, records or credentials were needed. The deterministic builder now reconstructs all ten affected incumbent assets from the accepted overlays and those pinned Git sources, including the previous CPD export bundle. Uploaded files themselves were not put in GitHub.

The package uses the byte-verified c70efc94 Worker and the earlier two-route backend patch after its existing authentication. The new browser overlay runs the incumbent first and can only replace exact matching same-origin, signed-in, no-store JavaScript representations. It does not upload assets, change the hosting configuration, touch login routes, add a migration or modify billing. Five source merge conflicts were reconciled explicitly. A first DOM run caught stale-page handling missing from the old browser baseline; it was fixed using the reviewed self-contained research module. Identity reset preserves the incumbent behavior and adds OpenAlex state cleanup. Appraisal and learning documents accept DOI links without changing teaching or revision imports. The export bundle is rebuilt against the merged sources, and the deterministic compressed byte deltas are decoded and hash-checked before output.

## Evidence

- 46 local Workerd HTTP checks against the exact combined bundle with fictional accounts and D1: legacy login worked; all ten changed assets stayed gated and signed-in responses matched exact staged bytes; mocked OpenAlex denial left Europe PMC available; 40/day and 4/minute caps held; rollback preserved saved DOI/appraisal/CPD, blocked old editors and new DOI records, and allowed compatible edits. No D1 schema change or live billing.
- 21 focused local DOM/module tests against the reconciled modules: identifier and full-text handoffs, safe expression handling, pagination and stale responses, DOI round-trip, access labels, in-app research focus return and retained results on failure. This is not physical-device or hosted UI acceptance.
- Built the actual PDF and DOCX with fictional records. Their DOI links were present; filtered evidence omitted the excluded record. DOCX content and relationships were checked. No real workspace was opened.
- The locally built flags-off version keeps OpenAlex and new DOI saves disabled. The active rehearsal artifact requires a fictional runtime marker and is not an activation candidate. The flags-off local build SHA-256 is `e3a56aad4af6d90934ae96fee8ce05d248eca072c6a9a4d7dea105b96fdaaf42` (1,131,215 bytes; 525,244 gzip bytes). No package was uploaded.

## Remaining release gates

1. Read back the active Worker ID/config and the ten current signed-in asset hashes; compare against the receipt. The supplied three were captured from the protected preview; the others use verified archive hashes. Preflight all ten together before staging, since an unmatched file falls back to its incumbent bytes by design and a mixed graph must not be promoted.
2. Prove the exact release overlay and export workload on a protected runtime under Workers Free limits, without redoing unrelated tests. Check asset, gate, signed-in app and rollback in the candidate scope, then run the end-to-end [acceptance checklist](PROTECTED-RESEARCH-RELEASE-AND-ACCEPTANCE-2026-12-05.md). Do not spend or modify the existing preview to run QA.
3. Verify an inactive flags-off version, exact code/assets/settings/route bindings and the paired rollback. Only then provide scoped upload and promotion commands. Do not use the mixed development package or its rejected password migration. Do not roll back to a pre-DOI reader after writing DOI records. Do not expose the fixture key or install it on the main preview as part of the flags-off rollout.

## Local build and evidence commands

From a fresh checkout's sidekick directory (Node 24):

```bash
npm ci --no-audit --no-fund
node scripts/audit-protected-research-assets.mjs
node scripts/prepare-protected-research-browser.mjs "$(mktemp -d)/research-local"
node scripts/check-protected-research-browser-ui.mjs
# With a local installation of Miniflare 4.20251202.0:
SIDEKICK_MINIFLARE=/absolute/path/to/node_modules/miniflare \
  node scripts/check-protected-research-backend.mjs --browser
```

Disposable QA remains last verified offline and its temporary OpenAlex binding was removed. No further hosted requests, existing records, spend or live billing in this increment.
