# Storage continuation — proposal, not migration authority

15 December 2026. Local candidate based on `8fdbe3c35c9eaa1008b39ffe2e245424e994d178`. £0. No schema, infrastructure, live account, quota or price changes.

The saved investigation identified a genuine mismatch: a 2,097,152-byte request/storage ceiling exceeded D1's published 2,000,000-byte string/row ceiling. The local candidate separates the request bound from a conservative **1,900,000-byte normalized workspace** guard. It also checks the full projected row with owner/timestamp/revision and 256 bytes of header reserve against 2,000,000. This is conservative engineering, not a measured D1 physical allocation or hosted CPU guarantee.

## Implemented local protections

- Authenticated owner, origin, revision, source-version and entitlement checks remain in their existing order. Oversized normalized writes return HTTP 413 and `WORKSPACE_CAPACITY` before SQL mutation; the request stream remains independently bounded at 2 MiB.
- An existing larger row remains editable without byte growth, including reduction in stages, subject to the provider row reserve. No automatic stripping of abstracts, sources or notes, record deletion, quota change or migration occurs.
- Pending data stays in the original account's device cache/open tab after 413. Sync reports capacity, rather than a retryable connection failure. Export and reduction routes remain available. Reload and account separation have local tests. Actual browser quota failure remains governed by the existing explicit cache-failure warning; no promise of durable device storage when that warning is shown.
- At 70/85/95% of the normal guard, a text warning shows measured UTF-8 usage and opens Backups & privacy. A pending/error/conflict label remains visible. An exported copy does not itself reduce storage or confirm account saving.
- Existing workspace and backup schemas are unchanged. Standard accepted records fit the existing 4 MiB import envelope. A deliberately much larger pending recovery file can exceed that import bound: retain the original for review/reduction; do not claim that any arbitrary recovery file can be reimported unchanged.

Executed tests cover normalized ±1-byte boundaries, Unicode/JSON escapes, independent request ±1-byte bounds, request envelope normalization, non-growing legacy rows, read/export, stale revisions, owner mismatch, downgrade quotas, exact warning thresholds, rejected pending/cache/reload and account separation. SQLite/in-memory adapters are not actual D1. Hosted row/CPU evidence is still held.

## Preferred next design, only after approval

Prefer owner-scoped record rows over one permanently growing workspace blob when actual retention/capacity measurements justify the complexity. Keep a stable export adapter so the existing workspace/backup and Word/PDF/RIS formats remain portable. Evaluate a narrow chunked-workspace bridge only if it is demonstrably cheaper to maintain; it would preserve the full-upload/serialization cost and does not provide record paging or solve per-invocation CPU limits.

| Concern | Required design and acceptance |
|---|---|
| Existing data | Export/verify a protected backup, inventory owner/revision/counts and canonical bytes; backfill into new storage without changing the active reader. Compare all record text, IDs, source links, warnings and reading basis. No transformation that silently drops unknown supported fields. |
| Account isolation | Composite ownership keys on every record, source relationship, generation and index. Derive owner from authenticated context. Tests must use same record IDs across two owners, cross-owner joins, export and deletion. No profession/stage preference as authority. |
| Consistent writes | Retain the workspace revision as the concurrency authority. A batch's zero-row CAS is **not** automatically a rollback. The implementation must prove that stale or partly failed batches cannot expose any updated record. Either use a tested aborting transaction guard or stage immutable record versions and switch one owner-scoped head only after the generation is complete. |
| Generation alternative | Readers follow one committed owner/revision head. Stage all referenced immutable versions; verify the complete generation; conditionally swap the head. A failed CAS leaves the previous head authoritative. Incomplete/unreferenced generations remain invisible and are cleaned only under an approved retention policy. Do not create a fresh full copy of every record on every edit without measuring write/storage amplification. |
| API and old clients | Versioned reader/writer capability with explicit stale-client rejection. Retain the original full-workspace endpoint through a bounded compatibility adapter while old clients/rollbacks are permitted. Introduce record deltas/paging only after provenance, quotas and draft/conflict preservation are verified. |
| Exports | Reconstruct a complete, consistent committed generation before exporting; never mix revisions or omit paged records. Preserve original identifiers, source snapshots, actual CPD time, ordering and warnings. Round-trip through existing formats and both accepted readers. |
| Privacy/deletion | Cover both stores, staged generations, derived indexes, device-recovery instructions and documented provider retention. No silent recreation by a stale device after deletion. Backfill/retry must respect disabled/closed accounts. |
| Rollback | Keep the old row authoritative during backfill. Reversible read selection comes before any new-only writes. A return to sealed R6 cannot handle arbitrarily larger/new-shaped data; block that write mode until a separately approved compatible rollback adapter/successor exists. Never solve application rollback by restoring the live database. |
| Failure cases | Crash before/after head swap, unknown commit acknowledgement, partial staging, repeat import, duplicate requests, quota expiry mid-edit, concurrent devices, owner disable/deletion, malformed source, retracted source removed, interrupted export and migration restart. |

## Staged approval gates

1. No schema execution now. Prepare a minimal reviewed schema/API/rollback proposal and offline fixtures only when the owner approves that design work.
2. Separately approve exact additive schema and backfill scope against reconciled infrastructure, with source hashes, backup verification and a new bounded window. Do not reuse expired R6 plans or disposable resources as production storage.
3. Backfill with the original row authoritative; prove equality, resumability and privacy. Separately approve reader switch. Keep both formats within existing capacity while the old floor is a rollback option.
4. Approve a compatible rollback and all-client/version guards before accepting data beyond the historical model. Only then consider record-level writes/paging. No automatic old-table deletion; approve retention/cleanup separately.

## Capacity, cost and the proposed Free variant

The original storage model/results remain retained, with their assumptions and exclusions. New validated fictional sizing is in `../qa/evidence/free-allowance-capacity-2026-12-15.json`:

| Policy, unchanged unless owner approves | Selected 5,000-character abstract example | Selected large-field ASCII stress |
|---|---:|---:|
| Current Free | 63,201 bytes | 1,117,391 bytes |
| Proposed 20 papers / 5 appraisals / 10 reflections / 2 sets of 10 cards / 1 plan | 126,463 bytes | 2,269,543 bytes |

These are examples, not typical usage or safe count guarantees. Unicode, longer text and other fields change size. The proposed variant gives room for repeated learning, but can exceed the byte cap even within its count allowances. Keep current limits and prices until an explicit owner decision supported by repeat-use/value evidence. The saved 33 isolated policy checks are retained, not added to integrated results. The new affected regression run also exercises actual downgrade/record/export protections. Free remains advertisement-free; existing records remain available subject to safety and technical bounds.

More rows can reduce transfer and serialization but increase indexed row operations, storage and migration/backfill writes. Immutable generations can amplify costs further. D1 currently includes 5 million reads/100,000 writes daily on Free and 5 GB across the account, while a Free database is limited to 500 MB. Published paid D1 includes 25 billion reads/50 million writes monthly and 5 GB storage, with overage at $0.001/million reads, $1/million writes and $0.75/GB-month. Workers Paid has a $5/month account minimum; this is not authorised spending. Count all shared projects and routing; a mean local duration cannot establish the Free per-invocation CPU limit. Observe actual usage only under separately permitted read access, and require justified revenue/cost controls before any upgrade. No new service is needed for this candidate.

Primary provider pages rechecked 15 December: [D1 limits](https://developers.cloudflare.com/d1/platform/limits/), [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/), [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/). No current account utilisation was inspected.
