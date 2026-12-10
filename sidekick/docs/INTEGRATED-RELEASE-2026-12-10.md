# Integrated protected release · prepared locally, held for hosted verification

Feature source **060a7887a4a004d83c8f103c74056441be662433** incorporates the
accepted pathways, dashboards, source/appraisal/CPD workflow and filtered exports.
The new package changes only the sealed candidate's embedded static asset map:
three updated files and one new module. All authentication, account, membership,
API and billing code outside that map is byte-preserved. No new layer of runtime
wrappers, schema, service or intermediate deployment is needed.

| Artifact | Exact pin |
| --- | --- |
| New candidate SHA-256 | `f24b970c822892586652805f2462d605ffa102146dce6516f39b748c2117231d` |
| Existing compatible floor SHA-256 | `50253435b339328f3a66aa0943900d365a31a17c381c4678724e41a0f378ce2f` |
| Complete manifest body SHA-256 | `735a595c67eec603fd3c635a0c12143dcc4aebcebb7313a41c1fe88fd297a0a1` |
| Backing/effective inventories | 64 backing paths; 33 effective overrides; protected embedded owner script separately pinned |
| Backing preservation | All original 63 files retained byte-for-byte; only `career-pathways.js` added |

[Complete ledger](../release/integrated-feature-release-2026-12-10.json),
[local runtime receipt](../qa/evidence/integrated-feature-runtime-2026-12-10.json),
[reproducibility/gates](../qa/evidence/integrated-release-verification-2026-12-10.json).
The build record deliberately cannot assert runtime or hosted acceptance;
the separate runtime receipt proves the exact candidate/floor locally.
Old artifacts and their receipts remain unchanged.

## Reproduction

Use Node 24.22.3 and full Git history. From `sidekick/`, install locked application
dependencies and `npm ci --prefix qa/release-tools --no-audit --no-fund --ignore-scripts`.
The only extra tool dependency is pinned @noble/hashes 1.8.0 (MIT), outside the app.
It reproduces every one of the archived 63 provider hashes before adding the new
file. SHA-256 remains the independent content fingerprint.

```sh
node scripts/prepare-integrated-release.mjs /absolute/verified-sealed-package /absolute/new-output
INTEGRATED_RELEASE_PACKAGE=/absolute/new-output node --test qa/release-tools/integrated-release.test.mjs
```

Reuse the verified sealed package containing candidate, floor and `full-assets`;
if unavailable, reconstruct it once with `prepare-sealed-release.mjs`. It is
checked independently before use; a folder name or prior receipt alone is not
trusted. The integrated builder reads exact feature Git objects, verifies only
the approved four browser paths changed, retains the canonical export notice,
audits HTML/icons and both module dependency graphs, and generates the full
manifest. Output is exclusive; failed preparation does not publish a release
record. The runtime uses fresh fictional SQLite/accounts and blocked networking.
Its passing receipt is issued only after verified local fixture cleanup.

Two independent packages, manifests, release records and Worker modules matched
byte-for-byte. Five new tool checks passed: exact code/manifest, inherited bindings,
missing dependency, drift and tamper rejection. Eighteen affected auth/Stripe
activation-gate checks passed. The accepted 900 application checks and browser/
export receipts are retained: application source is unchanged in this batch.

The exact candidate/floor passed 128 backing-hash checks (64 per variant), 33
signed-in overlay hashes, owner script, new-module anonymous denial, fictional
login, typed same-D1 rollback, account isolation and stale-write rejection.
A third fictional account moved from a simulated paid term to Free: its 11
existing papers stayed readable/editable, a twelfth addition and a forged paid
claim were rejected, and rollback retained the same records/revision. This is
local entitlement evidence, not a Stripe-generated subscription or hosted CPU
measurement. Existing actual Free-fixture PDF/Word verification still applies
to the identical browser bytes.

Preparation initially stopped on an incorrectly scoped comparison to the older
historical backing lockfile; it now compares the feature lock to the sealed
engineering source. A symlinked dependency tree also changed esbuild's resolved
module path comments and failed the exact preview pin. Locked in-place installs
reproduced it; no pin was weakened. An initial overlay check used `.html` rather
than the fixture's canonical privacy route; it now uses the existing reviewed
path mapper. These local harness corrections do not explain the hosted 404.

## Hosted blocker and approval boundaries

The separately authorised **old sealed-pair** hosted diagnostic has now passed.
The [hosted receipt](../qa/evidence/sealed-hosted-rollback-2026-12-10.json) records
exact candidate/floor serving provenance, required 63 rollback hashes, same-D1
typed preservation, isolation, stale-write rejection and verified removal of
both disposable resources. Main remained `49165ebf` at 100%; no main or existing
D1 writes. Prior candidate inventory evidence is preserved without repeating it.
The historical 404 did not reproduce; its root cause remains unattributed.

The workspace's first CLI attempt stopped read-only because required proxy
settings were omitted from its child environment. The same-command comparison
verified the transport correction; application/auth/test logic was preserved.
OAuth was restored using the existing approved permissions; logout completed
and the CLI then reported not logged in. This does not prove the **new** integrated
candidate hosted: current approval has been fulfilled by the old-pair diagnostic.

A subsequent **new integrated** hosted attempt passed its 64 candidate backing
hashes, 33 overrides, authentication and fictional save, then stopped at browser
network transport before integrated rollback. [Partial receipt](../qa/evidence/integrated-hosted-partial-2026-12-10.json).
Both resources removed; logout and server-side token rejection verified. The
browser proxy/CA correction was verified with actual Chromium and API anonymous
reads, validation enabled and temporary trust removed. No new fixture followed.
[Targeted remainder](INTEGRATED-HOSTED-2026-12-10.md) is prepared for approval;
full integrated hosted acceptance remains open. [Inventory/staging decision brief](INTEGRATED-INVENTORY-AND-STAGING-DECISIONS-2026-12-10.md)
is conditional on its success. No main upload or traffic action is authorised.

One coherent updated protected release is technically prepared. It can replace
a needless intermediate release of the old UI **only after** the appropriate
new-candidate hosted checks are separately authorised and pass. The old approval was fulfilled and the later integrated fixture was consumed;
a fresh targeted remainder now needs approval.
Retain distinct inventory-uncertainty acceptance, inactive staging (floor first),
exact traffic/compatible rollback and physical acceptance decisions. Never assume
the 64-file proposed baseline attests to unknown historical assets.

`integrated-feature-version-metadata.mjs` prepares only a version-upload form:
exact code, complete manifest, Worker-first routing, closed billing/pilots and
protected binding checks. No network writer exists. A future operator must still
verify current/latest binding inheritance, authenticated manifest upload receipt,
extra Version URLs disabled and exact inactive readback. Cloudflare's official
[direct-upload guidance](https://developers.cloudflare.com/workers/static-assets/direct-upload/)
requires a complete manifest; version creation and traffic remain distinct.

## Remaining core review

- **Security/passkeys:** current release preserves accepted legacy controls.
  Raw default `dist-preview` remains unsuitable for main promotion because the
  branch contains the rejected KDF and gated passkey work. No passkey activation
  is bundled here. Existing recovery journal is locally durable SQLite; its
  real D1/transport integration, independently verified second channel, per-account
  continuity, exact-main-RP compatible rollback/maintenance and hosted CPU/device
  evidence remain prerequisites. Old QA-device success is retained, not main-RP
  acceptance. No real credential or contact changed.
- **Preference sync:** existing learning/library pilots retain independent flags,
  account/revision CAS, conflict reload, logout, export/delete and off-switch
  evidence. No repeated tests or optional schema activation. Career choice stays
  browser-only in this release. Future sync must use an allowlisted optional
  choice, server-derived account, explicit account/revision acknowledgement,
  tombstoned clear, export/deletion and no silent local upload. Its endpoint/schema
  and hosted two-device pilot need their own review; ordinary workspace sync is
  not preference-sync acceptance. Institutional sessions/credentials never sync.
- **Accessibility/interface:** prior Chromium/large-text/focus checks retained for
  identical bytes; no redesign. Native Safari/VoiceOver, standalone installation,
  manual screen-reader and independent dyslexic usability remain outstanding.
- **Stripe:** named sandbox and real signed-handler/clock procedure are already
  prepared in the pinned lifecycle handoff. Renewal, decline and terminal state
  require separate provider approval and verified sandbox access; local mocks
  and this simulated downgrade do not clear it. No live connector or billing.
- **Devices:** the existing device walkthrough now identifies the integrated
  artifact and only remaining/new checks. It does not authorise a fixture or
  require Andrew's Mac now. Anatomy/OpenAthens/supplier and independent reviews
  retain their holds. No additional spend or delegation.
