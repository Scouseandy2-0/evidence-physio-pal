# Protected preview promotion · hold, no deployment

## What passed

The exact non-anatomy candidate passed isolated Cloudflare QA and
same-D1 rollback. The owner then verified that saved work appeared on
iPhone. The two blank footer links were a documented Static Assets
redirect into an acceptance-only route allowlist; a targeted local
rehearsal now opens those pages signed in, without changing candidate
app assets. The Mac session reported verified teardown and an unchanged
main preview. This does not assert a second live footer retest or
approve public, paid, or tester access.

## Why the promotion package is not yet ready

- The verified module is the protected application preview artifact:
  `253778cfe7adca71b2e59ad8029c40bda24e4601ea47b37078282a68c6bf1723`.
  The temporary Worker wrapper, fixture SQLite/D1, accounts, trial and
  44-file test-only allowlist are not the package to promote. The main
  preview must retain existing assets outside the verified non-anatomy
  allowlist (including frozen anatomy), existing signed-in behaviour,
  account records and all access controls.
- The generic `deploy-protected-preview.sh` must not be used. Its
  main-auth interlock disallows ordinary source promotion, including
  rejected password changes; do not flip flags or remove the interlock to
  get past it. Historical scoped research/launch-review releases are for
  other bytes and not substitutes.
- The known incumbent is `49165ebf-543b-4a10-be51-1a5bab44eb19`.
  The isolated DOI-compatible rollback used the older
  `bb06f494c52ab5e08174e1f3f94a1587610bacb1` source floor on disposable
  D1. That does not prove the active main version is a suitable rollback
  on today's real D1 or give permission to restore that database.

## Decision sequence

1. Compare the reported incumbent with read-only version/settings
   evidence. Enumerate current runtime, account mode, existing D1 and
   rate-limit binding, secret **names only**, closed billing/pilot flags,
   routes, version previews and the existing static file inventory.
   Do not use the fixture's defaults as evidence or inspect user records.
2. Prepare an assets-preserving scoped package. Pin every changed file
   and preserve unchanged resources; prove that its auth and recovery
   are the approved incumbent's behaviour. If code, password policy,
   schema, optional feature flags, data shape or access routes differ,
   stop for a specific review. Do not repeat already passed tests on
   unchanged bytes.
3. Prove an inactive compatible version with unchanged bindings and a
   same-database rollback floor. If the floor is not independently
   established, hold. No migrations, schema restore, public URLs, or
   billing. An inactive upload also counts as a main write and requires
   approval before proceeding.
4. Return one decision to the owner with the exact intended versions,
   evidence and rollback conditions. Only after separate approval and
   a fresh read-back, promote the pinned version. Post-check anonymously
   and signed in with an existing authorised account, read-only; check
   the footer routes and verified assets, not real workspace content.
   Roll back code/asset version only if the approved safety conditions
   require it. Record the result.

No immediate owner action. The test copy is removed; revoke only the
temporary acceptance token if it is still active. No main preview write
was attempted or approved.
