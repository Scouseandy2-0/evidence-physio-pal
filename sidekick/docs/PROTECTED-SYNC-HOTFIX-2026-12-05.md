# Protected sync conflict hotfix candidate | 5 December 2026

**Saved inactive in Cloudflare as `154e8f2f`; not deployed.** This isolates the prior
verified cross-device save fix from the rest of the development branch.
The incumbent is the last verified protected app version `e8645bc5`. No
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

## Release gate and current workaround

This is a **sync.js** candidate, not reusable approval to alter the
existing app.js-only lane. Before promoting, verify the exact hosted
incumbent and unchanged settings; independently check the underlay's
signed-in sync.js checksum using an approved, read-only route; then save
the candidate inactive, read back its source, and confirm rollback. After
any promotion verify the signed-out gates and confirm the signed-in
asset actually changed, since an unexpected input intentionally leaves
the old asset untouched. Do not treat the local rehearsal as hosted
evidence. Do not promote the mixed development Worker.

Until then, if the protected app shows a sync conflict, save the device
recovery export before reloading or switching devices, and use the
explicit combine/recovery controls rather than trying to force a save.
