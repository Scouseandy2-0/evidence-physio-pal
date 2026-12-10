# Integrated inventory and protected staging · ready for separate approval

**Owner decisions accepted 10 December:** Andrew explicitly adopted the pinned
64-file/33-override forward baseline, acknowledging unidentified historical asset
uncertainty without claiming complete equivalence. He separately authorised only
inactive staging, exact floor first then candidate, preserving all versions,
bindings, secrets, controls and disabled features. Traffic is not authorised.
[Recorded scope](../qa/evidence/inventory-acceptance-2026-12-10.json).
The original decision proposal below remains evidence; this paragraph supersedes
its pending-approval wording. Staging result/readback will be recorded separately.

The bounded staging entry point permits only asset-session registration, requested
asset-file uploads and strict version-only creation. Three new staging-guard tests
passed for forbidden write endpoints, runtime drift and unapproved asset buckets.
No existing local/hosted application verification was repeated. Fresh read-only
source/config checks precede each upload; 62 existing main versions were listed.


No inventory, main staging or traffic decision below has been approved or
executed. Sealed rollback `188abf9` and partial integrated audit `93eb467` remain
accepted. The additionally authorised [targeted remainder passed](../qa/evidence/integrated-hosted-completion-2026-12-10.json):
hosted career/research/CPD/isolation, all 64 floor hashes, exact same-D1 typed/new
record preservation and stale writes. Candidate 64/33 evidence was retained.
Both resources were removed; main remained `49165ebf` at 100%, extra Version URLs
off. Logout and server-side token rejection passed. TLS validation stayed enabled;
no actual publisher/institution access was tested and no native acceptance inferred.
The [single checklist](CONSOLIDATED-LAUNCH-GATES-2026-12-06.md) remains authoritative.

The following **two separate owner decisions** are now ready. This document
is a reviewable proposal, not execution authority. £0 additional spend.

## Exact proposed release

| Item | Pin |
| --- | --- |
| Candidate | `f24b970c822892586652805f2462d605ffa102146dce6516f39b748c2117231d` |
| Compatible floor | `50253435b339328f3a66aa0943900d365a31a17c381c4678724e41a0f378ce2f` |
| Complete 64-file manifest | `735a595c67eec603fd3c635a0c12143dcc4aebcebb7313a41c1fe88fd297a0a1` |
| Browser feature source | `060a7887a4a004d83c8f103c74056441be662433` |
| Current protected traffic | `49165ebf-543b-4a10-be51-1a5bab44eb19`, 100% |
| Latest inactive upload, read-only verified | `a0667ea8-487c-496d-b92e-aab38e6e997f` |

## Inventory disposition for later owner approval

The full new manifest and dependency graphs are known. All 63 reconstructed
backing files are preserved unchanged and `career-pathways.js` is added; the
candidate provides 33 explicit overrides. This is an auditable proposed **new
baseline**, not proof of the complete historical live inventory. The first full
upload and later 2 December rebuild each reconstruct 63 files. Seven older Mac
lists show 62 recognised paths, but predate the added `anatomy-practice.js`.
There is no authoritative original archive or full provider manifest/retention
chain. Unknown old paths or different historical bytes remain possible.
Existing published Version API investigation did not expose that underlying
inventory; another identical lookup would add no evidence.

With hosted proof complete, the concrete choices are:

- **Adopt the explicit forward baseline:** authorise those exact 64 files and
  33 overrides as the protected release's complete set, acknowledging that
  unlisted historical paths are not guaranteed to carry forward. Preserve old
  versions/evidence and the incumbent; do not assert historical equivalence or
  silently drop any newly identified required file. No new anatomy is developed.
- **Hold for historical provenance:** keep the current preview and obtain an
  authoritative original upload archive/manifest before replacing its asset set.
  Do not repeat broad filesystem/provider searches without a new source.

Recommendation is forward-baseline adoption if Andrew accepts the disclosed
unknown-path risk. If exact preservation
of every unknown legacy path is required, keep the hold. No such acceptance is
inferred from hosted testing, the local 900-test pass or this document.

## Separate inactive-staging decision, after inventory disposition

Authorise only the exact pinned pair as inactive versions of
`physiosidekick-preview`, **floor first**, using the complete manifest, authenticated
asset-upload completion receipt and version-only endpoint. The offline form
builder already checks exact module/manifest hashes, Worker-first routing,
protected bindings and closed optional flags. It is not a cloud writer.
Never use a bare script deployment, raw branch `dist-preview`, `keep_assets` on
an unproved set, guessed provider token, D1 restore, migration or secret reset.

The [fresh read-only context](../qa/evidence/integrated-main-staging-context-2026-12-10.json)
compares active `49165ebf` and latest inactive `a0667ea8`: their redacted binding
descriptors match, D1 is `c8e0f027-6af8-420a-891d-5a6bd80b1fbd`, rate limiter
namespace is `76030191` (5/60 seconds), account mode is multi and billing flags
are false. Normal workers.dev remains enabled and extra Version URLs disabled.
Runtime reports `2026-11-30`, standard usage and Worker-first assets. This reads
no secret values and cannot prove secret-value equality merely from names.

At action time re-read the active/latest versions and exact configuration.
Preserve all 15 binding references, including email recovery/Resend, by verified
provider inheritance from the unchanged latest source; do not copy secret values
or replace bindings. Strict inheritance and an unchanged latest-version source
are prerequisites, not assumptions. Stop if source/settings differ or a runtime
setting cannot be represented safely. Preserve authentication, owner identity,
existing D1, rate limiter, route policy, assets routing and disabled pilots/billing.
No plaintext secrets or fresh institution/supplier access is needed.

Read back each staged version's exact code, full manifest/asset receipt, settings,
protected bindings and disabled Version URLs. Recheck incumbent traffic is still
100% before/after each stage. Record the two new IDs only after provider readback;
old inactive IDs are not the new integrated pair. No main upload has occurred.

**Traffic is a later decision:** approval of staging must not enable promotion,
public access or billing. After exact inactive readback, present the new candidate
and compatible floor IDs, approved rollback response and remaining physical-device
acceptance. Do not combine inventory acceptance, staging, traffic or clinical/
security/Stripe/OpenAthens/anatomy gates into a single implied approval.
