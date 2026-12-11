# Protected non-anatomy core · 11 December 2026

**Hosted verification and inactive staging passed. Exact candidate promotion/failure-only rollback is approved; secure access is pending before execution. Optional activation remains unapproved.**
Tooling/source: `8eef309923129f7fff8b42b687636990ce082b80`.
The [single completion checklist](CONSOLIDATED-LAUNCH-GATES-2026-12-06.md) remains authoritative.

The [complete release pin](../release/nonanatomy-core-2026-12-11.json) has SHA-256
`2026697dd69713ca36099c5d20d3aa38642fd1d48685dcedbf2cf4f6a82a2b9f`.
Two separately generated packages match exactly. Their 64 backing files retain
manifest `735a595c67eec603fd3c635a0c12143dcc4aebcebb7313a41c1fe88fd297a0a1`;
each effective inventory has 33 overrides. Historical equivalence remains unproved.

| Module | Candidate SHA-256 | Compatible floor SHA-256 |
| --- | --- | --- |
| index.mjs | `316d84265402e3635e0125067f71510e02d71c9e99c240d75d193569c5a2cee9` | Same |
| protected-core.mjs | `7d42e4ef5d187ffbfc9a550b00044fdd2b5e024d9badf38c8f28f7107ec46871` | `b34d60b8f4ac7b36f80cf06749a2c8aa5b9105a4eb6d8dfc109ef42d861823c1` |
| career-api.mjs | `91c7d28c4e582ffd493bc244870aca07e3e0ec9f4e6f9d0725d6fda7d7c3c98a` | Same |

The sealed authentication/session/recovery implementations are retained. Three
exact substitutions add career routing, gated capability and optional preference
export. Two browser files change: app.js and career-pathways.js. The entry forces
career sync off even if a true flag is supplied. Billing stays off in the sealed
application. No main schema change is needed; export checks for the optional table
and succeeds when it does not exist. The floor includes the same optional export
reader with the preceding accepted UI. No rejected raw KDF/passkey build is used.

The reviewed lock change is only dev-only css-what 8.0.0 → 8.1.0. Both reproduced
parser failures and deep serialization now pass; audit reports zero known
advisories. Candidate/floor modules, all overlays and backing bytes are identical
before and after that tool patch. No deployed dependency was changed. Old held
owner-auth pins remain stale and blocked; they were not rewritten.

[Local verification](../qa/evidence/nonanatomy-core-local-2026-12-11.json): final
Node 24.22.3 regression **938/938**, no failures/skips, with archived full output.
The exact modules passed actual normal gate/account sign-in against fictional
SQLite, protected changed-asset hashes, forced-off behaviour, absent-schema
export, account isolation, Paid→Free retention/edit/export of 11 papers, refusal
of extra over-quota creation, same-database rollback and actual member deletion
cascade. No external requests in that rehearsal. The four expected blocked-owner
checks also pass; the production interlock remains unchanged.

[Reproducibility](../qa/evidence/nonanatomy-core-reproducibility-2026-12-11.json)
ties both final package inventories to the exact module/dependency bytes in the
runtime receipt. Package status booleans are conservative creation-time defaults;
separate evidence closes local checks only. Hosted/device/independent acceptance
is not inferred from local evidence. The earlier successful PDF/Word, research,
education and stable deployment receipts retain their original scope.

Reproduction uses the pinned Node version and existing locked dependencies:

```sh
node scripts/prepare-nonanatomy-core-release.mjs VERIFIED_INTEGRATED_PACKAGE NEW_OUTPUT
node scripts/rehearse-nonanatomy-core-release.mjs NEW_OUTPUT VERIFIED_INTEGRATED_PACKAGE
```

These are internal reproduction steps, not a request for Andrew to run Terminal.
The builder verifies dependencies and exact inputs and contains no cloud writer.
The offline multipart factory includes all three exact modules, explicit asset
completion and protected binding inheritance; altered modules/manifests, QA
credentials, the wrong D1 and optional activation are rejected. It does not grant
access to a provider or establish an inheritance source.

The existing protected application remains candidate
`1a4cee63-1ea0-4183-99ac-4ca8c48d0caf` with rollback
`5ed77f21-5639-4b18-9c8a-969ab7f72e28`. Do not replace either automatically.

Remaining decisions follow the existing separate gates:

1. **Career-sync pilot closed:** the owner accepted the complete hosted functional,
   rollback, same-D1 and cleanup receipt in `317a3e2`. Do not repeat it. That pilot's
   core is `9f8ec0fa…c013`; this flags-off release pair remains pinned to the distinct
   hashes above. Its hosted acceptance cannot be inferred from the pilot.
2. **Exact flags-off hosted gate complete:** the owner-authorised single fixture
   passed with unchanged modules and inventory. See the final receipt below. No
   repeat fixture, rebuild or full regression is needed for this result.
3. **Inactive staging complete:** separate approval was received and the exact
   floor then candidate passed all required readbacks. See the final IDs and
   receipt below. No repeat upload is authorised or needed; stable traffic remains
   unchanged and all prior versions/secrets/bindings are retained.
4. The resulting exact inactive IDs below now require a separate traffic decision.
   Keep the currently accepted rollback until its replacement is accepted.
5. Main sync schema/activation, other preference/provider pilots, passkeys, billing,
   native acceptance and independent reviews each retain their own gate. This
   package cannot enable career sync by changing a binding alone.

Preserved genuine monthly Stripe evidence covers first payment, renewal, signed
replay, expiry and failed-payment entitlement removal. The remaining annual,
payment-recovery and terminal cancellation verification is now complete with
provider/handler signatures, readbacks and cleanup; see the consolidated checklist.
This does not enable billing or replace the separate live/commercial approval gate. Native acceptance is consolidated in the existing
[Mac/iPhone walkthrough](MAC-IPHONE-PRIVATE-ACCEPTANCE-2026-12-06.md). Written
institution/provider permissions, independent qualified reviews and every-account
recovery continuity remain external/human requirements. No anatomy development,
supplier contact, public access, live billing, new monitoring, extra agent or spend.

## Minimum remaining release verification

Retained procedure: the authorised single execution is complete in the result below.

No application, dependency or accepted artifact change was needed for the latest
provider-tool corrections; do not rebuild or repeat the 938-check suite for them.
For a separately approved single protected fixture of this **exact flags-off pair**:

- Read the complete existing pin and verify all three stored modules per phase,
  runtime/bindings, protected asset inventory completion and the two changed asset
  digests. Reuse accepted unchanged export/research/education evidence.
- Use fictional accounts only: normal sign-in, changed chooser/export behaviour,
  optional-table-absent export, forced-off sync even with a true binding, one
  isolated workspace/save and account-isolation check. No main database change.
- Switch to the exact paired floor on the same disposable database and confirm
  preservation/read/export/deletion. Verify fixture removal and OAuth revocation.

If it passes, inactive floor-then-candidate staging and subsequent exact-ID traffic
promotion each require their existing separate approvals. Any future career-sync
main schema/activation, passkey rollout or billing activation is a separate gate.

## Targeted hosted result and next decision

[Final hosted evidence](../qa/evidence/nonanatomy-core-hosted-complete-2026-12-11.json)
records successful normal fictional sign-in, anonymous denial, exact stored modules,
six isolated bindings/runtime, all 64 backing and two changed overlay hashes in
**each** phase. Browser-only chooser persistence, forced-off sync despite a true
wrapper flag, absent-optional-table export, isolated save/export and foreign-account
refusal passed. Actual candidate-to-floor transition preserved the exact same-D1
records; floor reads/export, member deletion cascade and owner continuity passed.
The main 15-binding inheritance is a future staging check, not inferred from this
six-binding disposable fixture.

Temporary Worker/D1 removal and URL 404, plaintext client/secret removal, browser
cleanup, OAuth logout/local absence and independent old-token rejection 403/9109
all passed. Main `1a4cee63` stayed at 100%, with unchanged settings/routes/bindings.
No accepted artifacts were rebuilt and the 938-check suite was not repeated.
QA candidate `970c8713-3f11-45b3-a313-8e95658f975c` and floor
`60b433c4-9a51-4816-8aba-9c47b52b156d` have been removed and are not main IDs.

**Historical pre-staging request (now completed below):** stage only this exact manifest's compatible floor,
then candidate, as inactive main versions. Use the existing explicit three-module
multipart factory and complete 64-file/33-override inventory; no QA wrapper or
fictional credentials enter a main form. First establish unchanged active deployment,
latest inheritance source, full non-secret binding values/runtime and protected
asset configuration. Inherit existing secrets strictly without reading/replacing
values. Stop on drift; independently verify each new stored module hash, asset
completion, 15 inherited bindings, inactive ID and stable 100% traffic. Preserve all
existing versions, records and rollback. This decision excludes D1 writes/schema,
optional features and promotion. After staging, seek separate approval using the
new exact main candidate/floor IDs; the resulting IDs are now recorded below.

Native acceptance and independent qualified human approval remain outstanding.
The single consolidated device walkthrough remains the place to record device
results; hosted Chromium is not Safari/iPhone/VoiceOver acceptance. Passkeys still
require pre-established recovery/continuity and separate exact-main-RP/device/CPU
and rollback approval. Written institutional permissions and optional pilot gates
are unchanged. No new product code is justified by these evidence-only updates.

## Inactive main pair verified · promotion decision pending

[Staging receipt](../qa/evidence/nonanatomy-core-inactive-staging-2026-12-11.json)
records exactly one floor upload followed by one candidate upload:

| Role | Exact inactive main version |
| --- | --- |
| Compatible rollback | `8a1c5c2e-549b-4434-9157-b684f9aaf0eb` |
| Candidate | `8e5e9152-beda-46c1-8514-1da1b4c9df39` |

All three stored module hashes per version matched the table above. The complete
64-path manifests received authenticated completion for each inactive attachment;
zero new asset byte uploads were requested. No direct provider full-manifest
readback is claimed. Exact modules retain all 33 verified overlays. Strict binding
inheritance retained all 15 binding descriptors and full non-secret values without
reading/replacing secret values. Runtime, security settings, closed billing and
disabled optional features matched throughout. Initial latest inheritance source
was the exact stored stable `1a4cee63` module; the candidate then inherited the
verified new floor. All 64 pre-existing versions remain preserved. Nine read-only
confirmations retained stable `1a4cee63` at 100% and unchanged deployment/routes.
OAuth logout/local absence and server rejection 403/9109 passed; no D1 permission,
query or write, schema change, rebuild, full suite repeat, optional activation or spend.

**Separate promotion approval to review:** candidate
`8e5e9152-beda-46c1-8514-1da1b4c9df39` to 100%, with failure-only controlled rollback
to `8a1c5c2e-549b-4434-9157-b684f9aaf0eb` if mandatory post-promotion verification
fails. Reuse existing versions; recheck exact provenance/settings/deployment before
the traffic action and verify only required authentication, protected assets,
account isolation, changed chooser/export and application access afterwards.
Use fictional records only with controlled cleanup and preserve existing records.
Stop on drift or unexpected risk; verify OAuth cleanup. Main sync/schema, providers,
passkeys and billing remain separately held. No promotion has been performed.

## Promotion approved · authentication pending

The owner has approved the exact candidate/floor traffic decision above. Do not
seek that decision again or repeat uploads. Controller checkpoint `55a158a` and
its three focused safety checks are saved; hosted operation is not yet verified.
[Authentication blocker](../qa/evidence/nonanatomy-core-promotion-authentication-blocker-2026-12-11.json)
records expired Cloudflare pairing and one rejected secure preview-gate entry,
with no temporary CLI credential and no traffic or record changes. Finish normal
browser preview/account authentication before obtaining the next short-lived
Cloudflare code. Continue with exact read-only preflight, approved promotion,
targeted browser/anonymous acceptance and failure-only rollback if mandatory
checks fail; revoke temporary OAuth. All other release restrictions remain.
