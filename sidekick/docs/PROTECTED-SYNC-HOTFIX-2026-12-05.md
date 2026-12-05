# Protected sync conflict hotfix | 5 December 2026

**Deployed to the protected preview as `154e8f2f` at 100%.** This isolates the prior
verified cross-device save fix from the rest of the development branch.
The previous protected app version was `e8645bc5`. No
new in-progress sync changes are included in this candidate. Its rollback
is the exact incumbent, not the older password-only Worker or an old backup.

## Scope and exact evidence

- Installed-version evidence SHA-256:
  `566be21b76dd006fee7822077ddebb91362cb07509db2c2c5ff92cb1a9c49a64`
- Candidate SHA-256:
  `c7ed7fcf31a31237935567da7276c96a3c7073d5321aa47211912047d339c7af`
- Only the already-authenticated, no-store JavaScript response for
  `/sync.js` can change. Input and replacement assets are individually
  checksum-pinned. Unknown input, denied requests, encoding, other paths,
  methods, origins and ranges pass through unchanged. Worker settings,
  auth/recovery behavior, workspace schema, billing and notice code are
  unchanged. Candidate gzip size was 178,232 bytes.
- The historical sync module and the tested 7dd7e7c fix have byte-identical
  workspace-data dependencies. The previous CSS, PDF and app.js overlays
  remain exactly as accepted. No database migration is included.
- Nineteen local checks passed, including exact signed-in asset response in
  workerd, signed-out denial, fictional owner setup, unchanged D1 row, and
  a save-conflict reload exercised through the exact served module against
  historical dependencies. The simulated older edit remained conflicted,
  and neither reload made a workspace write.

From `sidekick/` with the locked QA dependencies installed and both historic
source commits available:

```sh
node scripts/prepare-protected-sync-hotfix.mjs
node --check dist-sync-hotfix/candidate.mjs
node scripts/check-protected-sync-hotfix.mjs
```

Historical source refs: `310cfe26e3931d79843e33d816405e3413bcb439`
and `7dd7e7c0ac303a4bd25b9647ffc342f4857b4cdc`. The scripts do not
make provider calls or move traffic.

## Cloudflare staging, 5 December 2026

Cloudflare confirmed `e8645bc5` had 100% of traffic and its editor source
matched the pinned incumbent bytes before staging. `154e8f2f` was saved as
Ready without promotion, and reloading the saved source matched the
candidate checksum. The protected asset itself redirected to preview
sign-in in the cloud session; authenticated `/sync.js` readback, provider
settings review and promotion are still pending. All four CI workflows for
the candidate's development checkpoint passed; the 19 local candidate
checks were rerun successfully. No traffic, bindings, recovery or billing
settings were changed.

## Release gate and recovery workaround

This is a **sync.js** candidate, not reusable approval to alter the
existing app.js-only lane. Before promoting, verify the exact hosted
incumbent and unchanged settings; independently check the underlay's
signed-in sync.js checksum using an approved, read-only route; then save
the candidate inactive, read back its source, and confirm rollback. After
any promotion verify the signed-out gates and confirm the signed-in
asset actually changed, since an unexpected input intentionally leaves
the old asset untouched. Do not treat the local rehearsal as hosted
evidence. Do not promote the mixed development Worker.

If the protected app shows a sync conflict, save the device
recovery export before reloading or switching devices, and use the
explicit combine/recovery controls rather than trying to force a save.

## Protected deployment, 5 December 2026

- Andrew used his own authenticated Chrome session to download the hosted incumbent
  `/sync.js`. Its SHA-256 matched the pinned old asset:
  `7cbc93b32b53aeb1d1c04b5662e1d0e57e4bcbee7e93ab405aa1f98c319f2f4d`.
- The saved source was independently read back and matched the candidate checksum.
  Cloudflare showed `e8645bc5` at 100% immediately before promotion and
  `154e8f2f` Ready at 100% after promotion. Restore only `e8645bc5` if this
  asset-only release needs rollback. No database rollback is part of this release.
- Account mode remains multi; billing and merchant readiness remain off. No
  cron configured; version preview URLs remain disabled. No bindings, secrets,
  database schema, recovery flows, real records or public registration changed.
- Post-deploy: 19 signed-out standard checks and five targeted hosted checks
  passed: sync, CSS, PDF script and billing checkout denied when signed out;
  owner setup preserved the protected return path.
- Signed-in verification of the patched bytes: **passed**. Andrew downloaded the hosted
  file again in his signed-in Chrome session after promotion. His SHA-256 matched:
  `f03d22b051bbbd11ec0cf16bf24bec3bb96ea38486802eebdc267da6dbdc0164`.
  This is separate from the successful local fictional save-conflict test.
