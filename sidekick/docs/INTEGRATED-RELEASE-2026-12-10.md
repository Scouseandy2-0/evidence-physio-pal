# Integrated protected release · staged inactive, promotion held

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

## Hosted completion and remaining approval boundaries

The accepted old sealed rollback at `188abf9` remains complete and was not
repeated. The first integrated fixture passed all 64 candidate backing hashes,
33 overrides, authentication and save before a browser transport failure.
That [accepted partial receipt](../qa/evidence/integrated-hosted-partial-2026-12-10.json)
is retained unchanged. After separately authorised targeted continuation, the
[completion receipt](../qa/evidence/integrated-hosted-completion-2026-12-10.json)
now proves the integrated hosted application and compatible same-D1 floor.

Hosted Chromium with TLS validation enabled verified Student/Professional/
Advanced dashboards, shared navigation, actual fictional account saves,
appraisal/linked CPD, returned progress, record reuse and account isolation.
Research results were synthetic interceptions; no live provider/entitlement claim.
All 64 rollback assets and protection, exact typed/new-workflow record retention
and stale-write rejection passed. The completed candidate inventory and full
900-test suite were not rerun. No application bytes changed.

Both temporary resources were verified removed, main `49165ebf` stayed at 100%
and extra Version URLs stayed off. OAuth logout, local credential absence and
server-side old-token rejection (403/code 9109) passed; temporary browser trust
entry removal verified. Disposable versions `b75b7923` and `353bf605` were removed
and are not main staging/promotion IDs. No speculative retries or extra fixture.

Andrew explicitly accepted the forward baseline with disclosed historical
uncertainty and separately authorised inactive staging. [Verified main receipt](../qa/evidence/integrated-inactive-staging-2026-12-10.json):
floor `5ed77f21-5639-4b18-9c8a-969ab7f72e28`, then candidate
`1a4cee63-1ea0-4183-99ac-4ca8c48d0caf`, exact stored code hashes, complete manifest
and authenticated asset attachments, strict inheritance of all 15 references,
matched settings and 62 previous versions retained. Main `49165ebf` remained at
100%, Version URLs off. No historical equivalence or full manifest API readback
is invented. No D1/secret/config/route/traffic changes or extra spend.

One immediate candidate GET returned documented code 100146; uploads stopped.
GET-only reconciliation verified the already uploaded version, with no re-upload.
OAuth logout and server-side revocation passed. The [promotion decision](INTEGRATED-INVENTORY-AND-STAGING-DECISIONS-2026-12-10.md#promotion-decision-now-ready)
now needs separate exact-ID authority; native-device and other programme gates
remain. Do not repeat testing or stage another pair for unchanged bytes.

`integrated-feature-version-metadata.mjs` prepares only a version-upload form:
exact code, complete manifest, Worker-first routing, closed billing/pilots and
protected binding checks. The bounded staging writer completed authenticated manifest upload,
strict inheritance, disabled extra Version URLs and exact inactive readback.
No deployment/traffic writer was used. A future promotion operator must recheck
current traffic/latest/source before the separately authorised action. Cloudflare's official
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
